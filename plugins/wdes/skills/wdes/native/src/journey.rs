//! Replay user-authored, assertion-terminated tasks on isolated test pages.
use std::fs;

use anyhow::{ensure, Context, Result};
use serde_json::Value;
use wdes_native::util::{inside, read_json};

use crate::review;

#[derive(clap::Args)]
pub struct Args {
    #[command(flatten)]
    options: review::Options,
    /// Project-relative fixture or loopback test server.
    #[arg(long)]
    page: String,
    /// Project-relative JSON file with actions and a final assertion.
    #[arg(long)]
    flow: String,
}

fn validate(flow: &Value) -> Result<()> {
    let steps = flow["steps"].as_array().context("Supply a steps array")?;
    ensure!(
        flow.as_object().is_some_and(|m| m.len() == 1),
        "Expected a single steps field"
    );
    ensure!(
        (2..=50).contains(&steps.len()),
        "Use 2 to 50 steps including an action and a final assertion"
    );
    let mut interacted = false;
    for (index, step) in steps.iter().enumerate() {
        let n = index + 1;
        let selector = step["selector"].as_str().unwrap_or_default();
        ensure!(
            !selector.trim().is_empty() && selector.len() <= 512,
            "Step {n} needs a short selector"
        );
        let action = step["action"].as_str().unwrap_or_default();
        let required = match action {
            "click" | "check" | "uncheck" | "expect_visible" | "expect_in_view"
            | "expect_focus" => None,
            "fill" | "select" | "expect_text" | "expect_value" => Some("value"),
            "press" => Some("key"),
            _ => anyhow::bail!("Unknown action at step {n}"),
        };
        if let Some(field) = required {
            ensure!(
                step[field].as_str().is_some_and(|s| s.len() <= 4096
                    && (field != "key" || (!s.trim().is_empty() && s.len() <= 64))),
                "Missing or invalid {field} at step {n}"
            );
        }
        ensure!(
            step.as_object()
                .is_some_and(|m| m.len() == 2 + usize::from(required.is_some())),
            "Unexpected fields at step {n}"
        );
        let assertion = action.starts_with("expect_");
        interacted |= !assertion;
        if n == steps.len() {
            ensure!(
                interacted && assertion,
                "Include an action and end with an explicit assertion"
            );
        }
    }
    Ok(())
}

pub fn run(args: Args) -> Result<u8> {
    let file = inside(&args.options.project, &args.flow)?;
    ensure!(
        file.is_file() && fs::metadata(&file)?.len() <= 262_144,
        "Use a flow file up to 256 KiB"
    );
    // Avoid quoting user input from parser diagnostics.
    let flow = read_json(&file)
        .map_err(|_| anyhow::anyhow!("Expected valid flow JSON with unique keys"))?;
    validate(&flow)?;
    args.options.run(
        &[args.page],
        "journey",
        flow,
        concat!(
            include_str!("../../scripts/exposure.cjs"),
            include_str!("../../scripts/journey.cjs")
        ),
    )
}
