mod inventory;
mod rules;

use std::path::PathBuf;
use std::process::ExitCode;

use clap::{Parser, Subcommand};

#[derive(Parser)]
#[command(version, about)]
struct Cli {
    #[command(subcommand)]
    command: Command,
}

#[derive(Subcommand)]
enum Command {
    /// Inspect package manifests and locate candidate files in a Git checkout.
    Inventory { project: PathBuf },
    /// Look up entries in the WDES catalog bundled with this build.
    Rules {
        #[command(subcommand)]
        action: rules::Action,
    },
}

fn main() -> ExitCode {
    match Cli::parse().command {
        Command::Inventory { project } => match inventory::run(&project) {
            Ok(()) => ExitCode::SUCCESS,
            Err(message) => {
                eprintln!(
                    "{}",
                    serde_json::json!({"decision": "insufficient_evidence", "error": message})
                );
                ExitCode::from(2)
            }
        },
        Command::Rules { action } => match rules::run(action) {
            Ok(code) => ExitCode::from(code as u8),
            Err(message) => {
                eprintln!("{message}");
                ExitCode::from(2)
            }
        },
    }
}
