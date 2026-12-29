# Use WDES as a standalone skill

From the WDES checkout, use Node.js 20 or newer to create a local bundle.
Choose a new directory inside an existing parent. The exporter uses only
Node built-ins and refuses to overwrite an existing destination.

```sh
node scripts/export-skill.mjs --out ../wdes-bundle
```

The bundle contains the complete `wdes/` skill and a sorted `SHA256SUMS`
file. To check the exported bytes on Linux, run `sha256sum -c SHA256SUMS`
from the bundle directory. On macOS, use `shasum -a 256 -c SHA256SUMS`.
Checksums detect changes after export. Use a trusted source checkout.

## Try it in a project

1. **Codex** — Copy the entire exported `wdes/` folder into the target
   project's `.agents/skills/` directory. Confirm the file is at
   `.agents/skills/wdes/SKILL.md`. Start a new session and ask `$wdes help`.
2. **Other agents** — If the host supports directory-based skills, put
   `wdes/` under its documented skills directory and use its invocation
   syntax. If it supports file reading only, point it to `wdes/SKILL.md`
   and ask it to follow the relative reference links.

Try “Review the checkout form for unclear labels and keyboard navigation.
Report the evidence and leave the code unchanged.” An agent with file
access can consult the catalog and critique the source. It should mark
untested browser behavior as `NOT RUN`.

## Use the standard without Rust

Read the [catalog](../plugins/wdes/skills/wdes/references/standard/STANDARD.md)
and follow the relevant links in SKILL.md. Ask for evidence and a retest for
each confirmed issue. Keep unsupported checks marked as untested.

## Optional native tools

The export includes Rust source, templates and bridge scripts. To build
the CLI with Rust and Cargo, run these commands from the bundle directory.

```sh
cargo install --locked --path wdes/native
wdes-native rules validate
```

Cargo may download dependencies. Browser workflows additionally need
Node.js, Playwright and Chromium. See the [setup guide](../README.md#installation)
for details. Installing the skill alone leaves these tools uninstalled.

The exporter includes the [MIT license](../LICENSE), `agents/openai.yaml`, the skill instructions and Cargo manifests. It reads `assets/`, `scripts/`, `references/` and `native/src/`
from your working copy. In a Git checkout, only tracked paths are eligible.
Edits to those paths are included. In a source archive, supported runtime
files are read from those directories. Use a clean copy and review the manifest
before sharing. Run `node --test scripts/export-skill.test.mjs` from the
checkout to test the exporter.
