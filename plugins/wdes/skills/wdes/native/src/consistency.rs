//! Compare rendered roles across related pages at the same viewport.
use std::collections::HashSet;

use anyhow::{ensure, Context, Result};
use serde_json::json;

use crate::review;

#[derive(clap::Args)]
pub struct Args {
    #[command(flatten)]
    options: review::Options,
    /// Supply two to sixteen distinct local pages in reference order.
    #[arg(long = "page", required = true)]
    pages: Vec<String>,
    /// Restrict checks to an explicit NAME=CSS_SELECTOR group. Repeat for variants.
    #[arg(long = "group")]
    groups: Vec<String>,
}

pub fn run(args: Args) -> Result<()> {
    ensure!(
        (2..=16).contains(&args.pages.len()),
        "Supply two to sixteen --page arguments"
    );
    ensure!(args.groups.len() <= 24, "Supply up to 24 groups");
    let mut names = HashSet::new();
    let mut groups = Vec::new();
    for group in &args.groups {
        let (name, selector) = group
            .split_once('=')
            .context("Expected NAME=CSS_SELECTOR")?;
        ensure!(
            (1..=48).contains(&name.len())
                && name
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
                && !selector.trim().is_empty()
                && selector.len() <= 512,
            "Use a short group name and CSS selector"
        );
        ensure!(names.insert(name), "Duplicate group name");
        groups.push(json!({"name":name,"selector":selector}));
    }
    args.options.run(
        &args.pages,
        "consistency",
        json!({"groups":groups}),
        include_str!("../../scripts/consistency.cjs"),
    )?;
    Ok(())
}
