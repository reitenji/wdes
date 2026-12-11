//! Run a private Playwright session. Only JSON data crosses the bridge.
use std::io::{Seek, Write};
use std::path::Path;
use std::process::{Command, Stdio};

use anyhow::{ensure, Context, Result};
use serde_json::json;

const BRIDGE: &str = include_str!("../../scripts/live.cjs");
const SCAN: &str = include_str!("../../scripts/live-scan.js");
const PANEL: &str = include_str!("../../scripts/live-panel.js");

pub fn run(root: &Path, source: &str, selector: Option<&str>, once: bool) -> Result<()> {
    ensure!(root.is_dir(), "Supply a project directory");
    let url = crate::browser::page_url(root, source)?;
    ensure!(
        url.username().is_empty() && url.password().is_none(),
        "Use a local URL without credentials"
    );
    if let Some(selector) = selector {
        ensure!(!selector.trim().is_empty(), "Supply a CSS selector");
    }
    let node = which::which("node").context("WDES live requires Node.js and Playwright")?;
    let session = tempfile::Builder::new().prefix("wdes-live-").tempdir()?;
    let settings = json!({
        "url":url.as_str(), "selector":selector, "once":once,
        "variants":session.path().join("variants.json"),
        "scan":SCAN, "panel":PANEL,
    });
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
    ensure!(status.success(), "WDES live browser session failed");
    Ok(())
}
