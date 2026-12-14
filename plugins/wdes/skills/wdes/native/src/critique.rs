//! Read-only observations and design trials, independent of audit gates.
use anyhow::{ensure, Result};
use serde_json::json;

use crate::review;

#[derive(clap::Args)]
pub struct Args {
    #[command(flatten)]
    options: review::Options,
    /// Project-relative HTML file or loopback development URL.
    #[arg(long)]
    page: String,
    /// What the visitor needs to do in this part of the page.
    #[arg(long, value_parser = ["scan", "read", "choose"])]
    intent: String,
    /// Unique CSS selector for the intended first point of attention.
    #[arg(long)]
    lead: String,
    /// Unique CSS selector for the next related fact or action.
    #[arg(long)]
    support: String,
    /// Optional CSS selector for comparable repeated elements.
    #[arg(long)]
    repeat: Option<String>,
    /// Same-role example on the page or in the baseline. Enables pointer sampling.
    #[arg(long)]
    peer: Option<String>,
    /// Separate local page for the example. Defaults to the lead selector there.
    #[arg(long)]
    baseline: Option<String>,
}

pub fn run(args: Args) -> Result<u8> {
    for selector in [&args.lead, &args.support]
        .into_iter()
        .chain(&args.repeat)
        .chain(&args.peer)
    {
        ensure!(
            !selector.trim().is_empty() && selector.len() <= 512,
            "Use a nonempty CSS selector up to 512 bytes"
        );
    }
    ensure!(
        args.lead.trim() != args.support.trim(),
        "Supply distinct lead and support elements"
    );
    let mut pages = vec![args.page];
    let mut peer = args.peer;
    if let Some(baseline) = args.baseline {
        pages.push(baseline);
        peer.get_or_insert_with(|| args.lead.clone());
    }
    args.options.run(
        &pages,
        "critique",
        json!({"intent":args.intent,"lead":args.lead,"support":args.support,"repeat":args.repeat,"peer":peer}),
        include_str!("../../scripts/critique.cjs"),
    )
}
