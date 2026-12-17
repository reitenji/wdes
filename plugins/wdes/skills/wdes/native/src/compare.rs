use std::{collections::HashSet, path::PathBuf};

use anyhow::{ensure, Context, Result};
use serde_json::json;
use wdes_native::live::{launch, local_url};

#[derive(clap::Args)]
pub struct Args {
    #[arg(long, default_value = ".")]
    project: PathBuf,
    /// Supply two to four project files or loopback URLs in display order.
    #[arg(long = "page", required = true)]
    pages: Vec<String>,
    /// Optional short display name for each page, in the same order.
    #[arg(long = "label")]
    labels: Vec<String>,
    /// Make an offline A/B ballot for exactly two pages. Hide labels until reveal.
    #[arg(long, conflicts_with_all = ["selector", "anchor", "wraps", "text_stress"])]
    blind: bool,
    /// Capture only what fits before scrolling in a blind comparison.
    #[arg(long, requires = "blind")]
    first_screen: bool,
    /// Measure one unique element on every page. Omit for page scope.
    #[arg(long)]
    selector: Option<String>,
    /// Also measure the next reading or action target, relative to the first page.
    #[arg(long, requires = "selector")]
    anchor: Option<String>,
    /// Measure auto, pretty and balance on the selection after each original capture.
    #[arg(long, requires = "selector")]
    wraps: bool,
    /// Try 200% root text and increased text spacing separately after the original capture.
    #[arg(long)]
    text_stress: bool,
    /// Up to eight WIDTHxHEIGHT pairs in CSS pixels.
    #[arg(
        long,
        value_delimiter = ',',
        default_value = "390x844,768x1024,1280x780"
    )]
    viewports: Vec<String>,
    /// A new, self-contained HTML file. Screenshots include visible page content.
    #[arg(long)]
    out: PathBuf,
}

pub fn run(args: Args) -> Result<()> {
    ensure!(args.project.is_dir(), "Supply a project directory");
    ensure!(
        !args.blind || args.pages.len() == 2,
        "Supply exactly two --page arguments for --blind"
    );
    ensure!(
        (2..=4).contains(&args.pages.len()),
        "Supply two to four --page arguments"
    );
    ensure!(
        args.labels.is_empty() || args.labels.len() == args.pages.len(),
        "Supply one --label per page or omit all labels"
    );
    ensure!(
        args.selector.as_ref().is_none_or(|s| !s.trim().is_empty()),
        "Supply a CSS selector"
    );
    ensure!(
        args.anchor.as_ref().is_none_or(|s| !s.trim().is_empty()),
        "Supply a CSS anchor selector"
    );
    let mut pages = Vec::new();
    for (i, page) in args.pages.iter().enumerate() {
        let url = local_url(&args.project, page)?;
        let label = args
            .labels
            .get(i)
            .map(|s| s.trim().to_owned())
            .unwrap_or_else(|| format!("Page {}", i + 1));
        ensure!(
            (1..=64).contains(&label.chars().count()),
            "Use 1 to 64 characters per label"
        );
        pages.push(json!({"url":url.as_str(),"label":label}));
    }
    if args.blind {
        ensure!(
            pages[0]["label"] != pages[1]["label"],
            "Use distinct --label values for --blind"
        );
    }
    ensure!(
        (1..=8).contains(&args.viewports.len()),
        "Use one to eight viewports"
    );
    let mut viewports = Vec::new();
    let mut unique = HashSet::new();
    for item in args.viewports {
        let (w, h) = item.split_once('x').context("Expected WIDTHxHEIGHT")?;
        let width: u16 = w.parse().context("Invalid viewport width")?;
        let height: u16 = h.parse().context("Invalid viewport height")?;
        ensure!(
            (240..=2560).contains(&width) && (240..=2560).contains(&height),
            "Choose viewport dimensions between 240 and 2560"
        );
        ensure!(unique.insert((width, height)), "Duplicate viewport");
        viewports.push(json!({"width":width, "height":height}));
    }
    let out = std::path::absolute(&args.out)?;
    ensure!(!out.try_exists()?, "Choose a new report file");
    ensure!(
        out.extension()
            .is_some_and(|s| s.eq_ignore_ascii_case("html")),
        "Use an .html report path"
    );
    ensure!(
        out.parent().is_some_and(|s| s.is_dir()),
        "Missing report directory"
    );
    let template = if args.blind {
        include_str!("../../assets/compare-blind.html")
    } else {
        include_str!("../../assets/comparison.html")
    };
    launch(
        &args.project,
        json!({
            "pages":pages, "viewports":viewports, "selector":args.selector, "anchor":args.anchor, "wraps":args.wraps,
            "textStress":args.text_stress, "firstScreen":args.first_screen,
            "once":true,"out":serde_json::to_value(&out)?,"template":template,"blind":args.blind,
        }),
    )
}
