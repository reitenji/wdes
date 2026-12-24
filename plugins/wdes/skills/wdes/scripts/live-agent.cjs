'use strict';

// Local IPC only. No listening TCP port, service credentials or page bindings.
function assistantAddress(id) {
  if (!/^[A-Za-z0-9]{20}$/.test(id)) throw Error('Invalid Live session code.');
  if (process.platform === 'win32') return '\\\\.\\pipe\\wdes-live-' + id;
  const address = require('node:path').join(require('node:os').tmpdir(), 'wdes-live-' + id, 'ai');
  if (Buffer.byteLength(address) > 103) throw Error('Use a shorter temporary directory for Live.');
  return address;
}

function assistantProject() {
  const root = require('node:fs').realpathSync(process.cwd());
  return require('node:crypto').createHash('sha256').update(root).digest('hex');
}

function pollAssistant(id, assistant, action) {
  const reply = action === 'reply' ? require('node:fs').readFileSync(0, 'utf8') : undefined;
  if (reply !== undefined && (!reply.trim() || Buffer.byteLength(reply) > 16384)) {
    console.error('Supply one design proposal of up to 16 KiB on stdin.');
    process.exitCode = 2;
    return;
  }
  const socket = require('node:net').connect(assistantAddress(id));
  socket.on('connect', () => socket.write(JSON.stringify({
    assistant, reply, project: assistantProject(), view: action === 'view',
  }) + '\n'));
  socket.on('error', () => {
    console.error('Live session unavailable. Check the code and keep the browser session open.');
    process.exitCode = 2;
  });
  socket.pipe(process.stdout);
}

async function createAssistant(id, capture) {
  const labels = { codex: 'Codex', claude: 'Claude', cursor: 'Cursor', gemini: 'Gemini',
    antigravity: 'Antigravity', agent: 'Agent' };
  const project = assistantProject();
  let listener, pending, response, workingUntil = 0;
  const clients = new Set();
  function send(socket, value) {
    if (!socket.destroyed && !socket.writableEnded) socket.end(JSON.stringify(value) + '\n');
    if (listener === socket) listener = null;
  }
  async function deliver() {
    if (!listener || !pending || listener.capturing) return;
    const socket = listener;
    const event = pending;
    let view;
    if (socket.view && event.event === 'generate') {
      socket.capturing = true;
      try { view = await capture(); }
      catch { view = { unavailable: true }; }
      socket.capturing = false;
      if (socket !== listener || event !== pending) return deliver();
    }
    send(socket, view ? { ...event, view } : event);
    // Keep a design request available for a resumed assistant until answered.
    if (pending.event === 'generate') workingUntil = Date.now() + 120000;
    else pending = null;
  }
  function receive(socket, message) {
    const { assistant, reply, project: requested, view } = JSON.parse(message);
    if (requested !== project) return send(socket, { event: 'wrong_project' });
    if (!Object.hasOwn(labels, assistant)) throw Error();
    if (reply !== undefined) {
      if (response || typeof reply !== 'string' || Buffer.byteLength(reply) > 16384 ||
          pending?.event !== 'generate' || JSON.parse(reply).requestId !== pending.requestId) {
        return send(socket, { event: 'rejected', reason: 'Check the current request and proposal.' });
      }
      response = { socket, reply };
      return;
    }
    if (listener) return send(socket, { event: 'busy' });
    listener = socket;
    socket.view = view === true;
    socket.label = labels[assistant];
    socket.setTimeout(600000, () => send(socket, { event: 'timeout' }));
    deliver();
  }
  const server = require('node:net').createServer(socket => {
    clients.add(socket);
    socket.on('close', () => {
      clients.delete(socket);
      if (listener === socket) listener = null;
    });
    socket.on('error', () => socket.destroy());
    socket.setTimeout(5000, () => socket.destroy());
    let buffer = '';
    socket.setEncoding('utf8');
    socket.on('data', function read(chunk) {
      buffer += chunk;
      if (buffer.length > 40000) return socket.destroy();
      if (!buffer.includes('\n')) return;
      socket.off('data', read);
      socket.setTimeout(0);
      socket.removeAllListeners('timeout');
      try { receive(socket, buffer); }
      catch { send(socket, { event: 'rejected', reason: 'Invalid message.' }); }
    });
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(assistantAddress(id), resolve);
  });
  return {
    get status() { return listener?.label || (workingUntil > Date.now() ? 'Working' : 'Connect AI'); },
    get reply() { return response?.reply; },
    observe(event) {
      if (['selected', 'generate', 'choice', 'previews'].includes(event.event)) {
        pending = ['generate', 'choice'].includes(event.event) ? event : null;
        workingUntil = 0;
        deliver();
      }
    },
    acknowledge(event) {
      if (response) send(response.socket, event);
      response = null;
      workingUntil = 0;
    },
    close() {
      for (const socket of clients) send(socket, { event: 'exit' });
      server.close();
    },
  };
}
if (module.parent) {
  module.exports = createAssistant;
  module.exports.poll = pollAssistant;
}
