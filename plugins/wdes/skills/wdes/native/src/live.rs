//! Run a private Playwright session. Only JSON data crosses the bridge.
use std::io::{Seek, Write};
use std::path::Path;
use std::process::{Command, Stdio};

use anyhow::{ensure, Context, Result};
use serde_json::{json, Value};

const BRIDGE: &str = include_str!("../../scripts/live.cjs");
const SCAN: &str = include_str!("../../scripts/live-scan.js");
const TYPOGRAPHY: &str = include_str!("../../scripts/live-type.js");
const PANEL: &str = include_str!("../../scripts/live-panel.js");
const OPTIONS: &str = include_str!("../../scripts/live-options.js");
const DEMO: &str = include_str!("../../assets/live.html");

pub fn run(
    root: &Path,
    source: Option<&str>,
    selector: Option<&str>,
    focus: &str,
    once: bool,
) -> Result<()> {
    ensure!(root.is_dir(), "Supply a project directory");
    let session = tempfile::Builder::new().prefix("wdes-live-").tempdir()?;
    let (url, selector) = match source {
        Some(source) => (local_url(root, source)?, selector),
        None => {
            std::fs::write(session.path().join("live.html"), DEMO)?;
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
    }
    let settings = json!({
        "url":url.as_str(), "selector":selector, "once":once,
        "variants":session.path().join("variants.json"),
        "panel":PANEL, "focus":focus,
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
    // Keep user input and embedded JavaScript out of the shell and OS argument limits.
    let mut input = tempfile::tempfile()?;
    serde_json::to_writer(&mut input, &settings)?;
    input.flush()?;
    input.rewind()?;
    let status = Command::new(node)
        .args(["-e", BRIDGE])
        .current_dir(root)
        .stdin(Stdio::from(input))
        .status()
        .context("Could not start live browser bridge")?;
    ensure!(status.success(), "WDES browser session failed");
    Ok(())
}
