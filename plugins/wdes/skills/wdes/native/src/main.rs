mod consistency;
mod critique;
mod guide;
mod inventory;
mod journey;
mod review;
mod rules;
mod visual;

use std::path::PathBuf;
use std::process::ExitCode;

use anyhow::{ensure, Result};
use clap::{Args, Parser, Subcommand, ValueEnum};
use serde_json::{json, Value};
use wdes_native::audit::{audit, sarif};
use wdes_native::evidence::{assess, policy_checks};
use wdes_native::util::read_json;

#[derive(Parser)]
#[command(version, about)]
struct Cli {
    #[command(subcommand)]
    command: Command,
}

#[derive(Args)]
struct Policy {
    /// Explicit policy file for this scope.
    #[arg(long)]
    policy: PathBuf,
    /// Reassess a previous evidence directory for comparison.
    #[arg(long)]
    baseline: Option<PathBuf>,
}

#[derive(Clone, Copy, ValueEnum)]
enum NumberKind {
    Integer,
    Decimal,
}

#[derive(Subcommand)]
enum Command {
    /// Check visual hierarchy for a reading, comparison or selection task.
    Critique(critique::Args),
    /// Inspect recurring visual roles across routes for inconsistent styles.
    Consistency(consistency::Args),
    /// Simulate a declared task and capture UX friction at multiple widths.
    Journey(journey::Args),
    /// Compare a local page against a Figma frame, PNG or another page.
    Visual(visual::Args),
    /// List standards by topic or read a chapter offline.
    Guide { topic: Option<String> },
    /// Inspect package manifests and locate candidate files in a Git checkout.
    Inventory { project: PathBuf },
    /// Look up rules or validate a narrative report.
    Rules {
        #[command(subcommand)]
        action: rules::Action,
    },
    /// Suggest localized input cases for a numeric field.
    NumberCases {
        #[arg(long)]
        locale: String,
        #[arg(long)]
        selector: String,
        #[arg(long, value_enum, default_value = "decimal")]
        kind: NumberKind,
    },
    /// Validate the declared quality gates and exceptions.
    CheckPolicy { policy: PathBuf },
    /// Run checks and publish a new evidence directory.
    Audit {
        #[arg(long)]
        project: PathBuf,
        #[arg(long)]
        out: PathBuf,
        /// Allow reviewed project commands from the policy.
        #[arg(long)]
        run_commands: bool,
        #[command(flatten)]
        scope: Policy,
    },
    /// Verify the evidence and compute the release decision.
    Assess {
        bundle: PathBuf,
        #[command(flatten)]
        scope: Policy,
    },
    /// Verify the evidence and write a SARIF 2.1.0 report to standard output.
    Sarif {
        bundle: PathBuf,
        #[command(flatten)]
        scope: Policy,
    },
}

fn number_cases(locale: &str, selector: &str, kind: NumberKind) -> Result<Value> {
    let mut parts = locale.split('-');
    let language = parts.next().unwrap_or_default();
    ensure!((2..=8).contains(&language.len()) && language.bytes().all(|c| c.is_ascii_alphabetic())
        && parts.all(|s| (1..=8).contains(&s.len()) && s.bytes().all(|c| c.is_ascii_alphanumeric())),
        "Supply a language tag, for example tr-TR or fr-FR");
    ensure!(
        !selector.trim().is_empty(),
        "Supply the numeric input selector"
    );
    let cases = ["plain", "grouped", "padded", "decimal", "invalid"].map(|variant| {
        let accepted =
            variant != "invalid" && (variant != "decimal" || matches!(kind, NumberKind::Decimal));
        json!({"case":variant,"locale":locale,"step":{
            "action":"fill_number","selector":selector,"variant":variant,
            "value":if variant=="decimal" {"1.50"} else {"1000000"},
            "method":if variant=="padded" {"paste"} else {"fill"}},
            "suggested_outcome":if accepted {"accept"} else {"reject"}})
    });
    Ok(json!(cases))
}

fn run(command: Command) -> Result<u8> {
    let export = matches!(command, Command::Sarif { .. });
    let result = match command {
        Command::Visual(args) => return visual::run(args),
        Command::Critique(args) => return critique::run(args),
        Command::Journey(args) => return journey::run(args),
        Command::Consistency(args) => {
            consistency::run(args)?;
            return Ok(0);
        }
        Command::Guide { topic } => {
            guide::show(topic.as_deref())?;
            return Ok(0);
        }
        Command::Inventory { project } => {
            inventory::run(&project).map_err(anyhow::Error::msg)?;
            return Ok(0);
        }
        Command::Rules { action } => return rules::run(action).map_err(anyhow::Error::msg),
        Command::NumberCases {
            locale,
            selector,
            kind,
        } => {
            println!(
                "{}",
                serde_json::to_string_pretty(&number_cases(&locale, &selector, kind)?)?
            );
            return Ok(0);
        }
        Command::CheckPolicy { policy } => {
            let count = policy_checks(&read_json(&policy)?)?.len();
            println!("Valid policy with {count} checks.");
            return Ok(0);
        }
        Command::Audit {
            project,
            out,
            run_commands,
            scope,
        } => {
            #[cfg(unix)]
            wdes_native::audit::listen_for_cancellation()?;
            audit(
                &project,
                &read_json(&scope.policy)?,
                &out,
                scope.baseline.as_deref(),
                run_commands,
            )?
        }
        Command::Assess { bundle, scope } | Command::Sarif { bundle, scope } => assess(
            &bundle,
            &read_json(&scope.policy)?,
            scope.baseline.as_deref(),
        )?,
    };
    let code = match result["decision"].as_str() {
        Some("eligible_for_scoped_review") => 0,
        Some("blocked") => 1,
        _ => 2,
    };
    let output = if export { sarif(&result) } else { result };
    println!("{}", serde_json::to_string_pretty(&output)?);
    Ok(code)
}

fn main() -> ExitCode {
    match run(Cli::parse().command) {
        Ok(code) => ExitCode::from(code),
        Err(error) => {
            eprintln!(
                "{}",
                json!({"decision":"insufficient_evidence","error":format!("{error:#}")})
            );
            ExitCode::from(2)
        }
    }
}
