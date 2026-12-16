//! Shared launch and output rules for local browser reviews.
use std::collections::HashSet;
use std::path::PathBuf;
use std::process::{Command, Stdio};

use anyhow::{ensure, Context, Result};
use serde_json::{json, Value};
use wdes_native::live::local_url;

const BRIDGE: &str = include_str!("../../scripts/review.cjs");
const REPORT: &str = include_str!("../../assets/review.html");

#[derive(clap::Args)]
pub struct Options {
    /// Root containing the page fixtures and any flow definitions.
    #[arg(long, default_value = ".")]
    pub project: PathBuf,
    /// Comma-separated WIDTHxHEIGHT pairs in CSS pixels.
    #[arg(long, value_delimiter = ',', default_value = "390x844,1280x800")]
    viewports: Vec<String>,
    /// Write a new offline HTML report and emit JSON to stdout.
    #[arg(long)]
    out: PathBuf,
}

impl Options {
    pub fn run(&self, pages: &[String], mode: &str, checks: Value, engine: &str) -> Result<u8> {
        ensure!(self.project.is_dir(), "Supply a project directory");
        let mut urls = Vec::new();
        for source in pages {
            let url = local_url(&self.project, source)?;
            ensure!(!urls.contains(&url), "Use distinct pages");
            urls.push(url);
        }
        ensure!(
            (1..=8).contains(&self.viewports.len()),
            "Supply one to eight viewports"
        );
        let mut viewports = Vec::new();
        let mut seen = HashSet::new();
        for item in &self.viewports {
            let (w, h) = item.split_once('x').context("Expected WIDTHxHEIGHT")?;
            let width: u16 = w.parse().context("Invalid viewport width")?;
            let height: u16 = h.parse().context("Invalid viewport height")?;
            ensure!(
                (240..=2560).contains(&width) && (240..=2560).contains(&height),
                "Choose viewport dimensions between 240 and 2560"
            );
            ensure!(seen.insert((width, height)), "Duplicate viewport");
            viewports.push(json!({"width":width,"height":height}));
        }
        let out = std::path::absolute(&self.out)?;
        ensure!(
            !out.try_exists()?
                && out
                    .extension()
                    .is_some_and(|s| s.eq_ignore_ascii_case("html")),
            "Supply a new .html report file"
        );
        ensure!(
            out.parent().is_some_and(|p| p.is_dir()),
            "Missing report directory"
        );
        let config = json!({"mode":mode,"checks":checks,"out":serde_json::to_value(&out)?,"viewports":viewports,
            "pages":urls.iter().map(|u|u.as_str()).collect::<Vec<_>>(),"template":REPORT});
        // Pass the flow through a pipe. Keep values off disk and out of the command line.
        let node =
            which::which("node").context("Install Node.js and Playwright for browser reviews")?;
        let mut child = Command::new(node)
            .args(["-e", &format!("{engine}\n{BRIDGE}")])
            .current_dir(&self.project)
            .stdin(Stdio::piped())
            .spawn()
            .context("Cannot start the local browser review")?;
        let input = child.stdin.take().context("Missing browser input pipe")?;
        let sent = serde_json::to_writer(input, &config);
        let status = child.wait()?;
        sent.context("Cannot send review to the browser")?;
        match status.code() {
            Some(0) => Ok(0),
            Some(1) if mode == "journey" && out.is_file() => Ok(1),
            _ => anyhow::bail!(
                "Browser review incomplete. Check the local page and Playwright installation."
            ),
        }
    }
}
