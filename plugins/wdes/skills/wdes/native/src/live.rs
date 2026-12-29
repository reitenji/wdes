//! Run a private Playwright session. Only JSON data crosses the bridge.
mod preferences;
pub use preferences::{preference_scores, preferences, Preferences};

use std::io::{Seek, Write};
use std::path::Path;
use std::process::{Command, Stdio};

use anyhow::{ensure, Context, Result};
use serde_json::{json, Value};

const BRIDGE: &str = concat!(
    include_str!("../../scripts/concept.cjs"),
    "\n",
    include_str!("../../scripts/live-agent.cjs"),
    "\n",
    include_str!("../../scripts/paint.cjs"),
    "\n",
    include_str!("../../scripts/live.cjs"),
    "\n",
    include_str!("../../scripts/live-write.cjs")
);
const SCAN: &str = include_str!("../../scripts/live-scan.js");
const TYPOGRAPHY: &str = include_str!("../../scripts/live-type.js");
const PANEL: &str = include_str!("../../scripts/live-panel.js");
const OPTIONS: &str = include_str!("../../scripts/live-options.js");
const DEMO: &str = include_str!("../../assets/live.html");

pub fn poll(session: &str, assistant: &str, reply: bool, view: bool) -> Result<()> {
    ensure!(
        session.len() == 20 && session.bytes().all(|b| b.is_ascii_alphanumeric()),
        "Use the session code from WDES Live"
    );
    let mut command = Command::new(which::which("node").context("Live requires Node.js")?);
    command.args([
        "-e",
        concat!(
            include_str!("../../scripts/live-agent.cjs"),
            "\npollAssistant(...process.argv.slice(1));"
        ),
        session,
        assistant,
        match (reply, view) {
            (true, _) => "reply",
            (_, true) => "view",
            _ => "poll",
        },
    ]);
    // Interrupting a foreground poll must close its socket immediately.
    #[cfg(unix)]
    {
        use std::os::unix::process::CommandExt;
        Err(command.exec().into())
    }
    #[cfg(not(unix))]
    {
        ensure!(command.status()?.success(), "Live connection failed");
        Ok(())
    }
}

pub enum Target<'a> {
    Page(&'a str),
    Demo(&'a str),
}

pub struct SessionOptions {
    pub once: bool,
    pub edit: bool,
    pub undo: bool,
    pub images: Vec<String>,
}

pub fn run(
    root: &Path,
    target: Target<'_>,
    selector: Option<&str>,
    focus: &str,
    options: SessionOptions,
) -> Result<()> {
    let SessionOptions {
        once,
        edit,
        undo,
        images,
    } = options;
    ensure!(root.is_dir(), "Supply a project directory");
    let writable = if edit || undo {
        let Target::Page(path) = target else {
            anyhow::bail!("Editing requires a local HTML file");
        };
        ensure!(!once && !(edit && undo), "Choose one Live mode");
        let file = Path::new(path);
        ensure!(
            !path.contains(':')
                && !path.contains(['\r', '\n'])
                && file.components().all(|part| matches!(
                    part,
                    std::path::Component::Normal(_) | std::path::Component::CurDir
                ))
                && file.extension().is_some_and(
                    |e| e.eq_ignore_ascii_case("html") || e.eq_ignore_ascii_case("htm")
                ),
            "Use a project-relative HTML file"
        );
        let base = root.canonicalize()?;
        let mut target = base.clone();
        for part in file.components() {
            target.push(part);
            ensure!(
                !target.symlink_metadata()?.is_symlink(),
                "Live edits cannot follow symlinks"
            );
        }
        ensure!(
            target.canonicalize()? == target && target.is_file(),
            "Expected a regular project file"
        );
        Some(path)
    } else {
        None
    };
    let session = tempfile::Builder::new()
        .prefix("wdes-live-")
        .rand_bytes(20)
        .tempdir()?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        std::fs::set_permissions(session.path(), std::fs::Permissions::from_mode(0o700))?;
    }
    let id = session
        .path()
        .file_name()
        .and_then(|s| s.to_str())
        .and_then(|name| name.strip_prefix("wdes-live-"))
        .context("Invalid Live session")?;
    let (url, selector) = match target {
        Target::Page(source) => (local_url(root, source)?, selector),
        Target::Demo(lang) => {
            let mut demo = DEMO.to_owned();
            if lang == "tr" {
                demo = demo.replacen(r#"<html lang="en">"#, r#"<html lang="tr">"#, 1);
            }
            std::fs::write(session.path().join("live.html"), demo)?;
            (
                crate::browser::page_url(session.path(), "live.html")?,
                selector.or(Some(if focus == "wrap" {
                    ".deck"
                } else {
                    "#headline"
                })),
            )
        }
    };
    if let Some(selector) = selector {
        ensure!(!selector.trim().is_empty(), "Supply a CSS selector");
    } else if once && focus == "design" {
        anyhow::bail!("Supply --selector to generate designs with --once");
    }
    let preferences = if !once && !undo {
        preference_scores(root)?
            .into_iter()
            .filter(|(k, _)| !k.starts_with("identity:"))
            .collect()
    } else {
        std::collections::BTreeMap::new()
    };
    let settings = json!({
        "url":url.as_str(), "selector":selector, "once":once,
        "session":id, "variants":serde_json::to_value(session.path().join("variants.json"))?,
        "writeFile":writable, "undo":undo, "preferences":preferences,
        "binary":serde_json::to_value(std::env::current_exe()?)?,
        "panel":PANEL, "focus":focus, "images":images,
    });
    launch(root, settings)
}

pub fn local_url(root: &Path, source: &str) -> Result<url::Url> {
    let url = crate::browser::page_url(root, source)?;
    ensure!(
        url.username().is_empty() && url.password().is_none(),
        "Use a local URL without credentials"
    );
    Ok(url)
}

pub fn launch(root: &Path, mut settings: Value) -> Result<()> {
    let node =
        which::which("node").context("WDES requires Node.js and Playwright for browser checks")?;
    settings["scan"] = SCAN.into();
    settings["options"] = OPTIONS.into();
    settings["typography"] = TYPOGRAPHY.into();
    // The embedded bridge exceeds the Windows command line limit. Keep the
    // program separate from project settings and run it as CommonJS even
    // when the project itself uses ES modules.
    let mut bridge = tempfile::Builder::new()
        .prefix("wdes-bridge-")
        .suffix(".cjs")
        .tempfile()?;
    bridge.write_all(BRIDGE.as_bytes())?;
    let bridge = bridge.into_temp_path();
    let mut input = tempfile::tempfile()?;
    serde_json::to_writer(&mut input, &settings)?;
    input.flush()?;
    input.rewind()?;
    let status = Command::new(node)
        .arg(&bridge)
        .current_dir(root)
        .stdin(Stdio::from(input))
        .status()
        .context("Could not start live browser bridge")?;
    ensure!(status.success(), "WDES browser session failed");
    Ok(())
}
