use std::path::{Path, PathBuf};
use std::process::Command;

use anyhow::{ensure, Context, Result};
use clap::Parser;
use serde_json::Value;
use wdes_native::util::parse_json;

/// Install the actual Codex marketplace package in isolation, then build and run its CLI.
#[derive(Parser)]
struct Args {
    #[arg(long, default_value = "codex")]
    codex: PathBuf,
    #[arg(long)]
    source: Option<String>,
    #[arg(long = "ref")]
    git_ref: Option<String>,
}

fn output(cmd: &mut Command) -> Result<Vec<u8>> {
    let result = cmd
        .output()
        .with_context(|| format!("Cannot start {}", cmd.get_program().to_string_lossy()))?;
    ensure!(
        result.status.success(),
        "{} exited with {}: {}{}",
        cmd.get_program().to_string_lossy(),
        result.status,
        String::from_utf8_lossy(&result.stderr),
        String::from_utf8_lossy(&result.stdout)
    );
    Ok(result.stdout)
}

fn main() -> Result<()> {
    let args = Args::parse();
    let repo = Path::new(env!("CARGO_MANIFEST_DIR"))
        .ancestors()
        .nth(5)
        .context("Missing repository root")?;
    let isolated = tempfile::tempdir()?;
    let codex = |options: &[&str]| {
        let mut command = Command::new(&args.codex);
        command
            .env("CODEX_HOME", isolated.path())
            .current_dir(isolated.path())
            .args(options);
        command
    };
    let mut add = codex(&["plugin", "marketplace", "add"]);
    if let Some(source) = args.source {
        add.arg(source);
    } else {
        add.arg(repo);
    }
    if let Some(reference) = args.git_ref {
        add.args(["--ref", &reference]);
    }
    output(add.arg("--json"))?;
    let installed = parse_json(&output(&mut codex(&[
        "plugin",
        "add",
        "wdes@wdes-marketplace",
        "--json",
    ]))?)?;
    let listing = output(&mut codex(&[
        "plugin",
        "list",
        "--marketplace",
        "wdes-marketplace",
        "--json",
    ]))?;
    let listing = parse_json(&listing)?;
    ensure!(
        listing["installed"]
            .as_array()
            .is_some_and(|plugins| plugins
                .iter()
                .any(|plugin| plugin["pluginId"] == "wdes@wdes-marketplace"
                    && plugin["version"] == env!("CARGO_PKG_VERSION"))),
        "Marketplace did not list the installed WDES version"
    );
    ensure!(
        installed["version"] == env!("CARGO_PKG_VERSION"),
        "Unexpected installed version"
    );
    let plugin = Path::new(
        installed["installedPath"]
            .as_str()
            .context("Missing installedPath")?,
    )
    .canonicalize()?;
    ensure!(
        plugin.starts_with(isolated.path().canonicalize()?),
        "Expected an isolated plugin copy"
    );
    let skill = plugin.join("skills/wdes");
    ensure!(skill.join("SKILL.md").is_file(), "Missing skill");
    let mut build = Command::new(env!("CARGO"));
    build
        .args(["install", "--offline", "--locked", "--path"])
        .arg(skill.join("native"))
        .arg("--root")
        .arg(isolated.path());
    if std::env::var_os("CARGO_TARGET_DIR").is_none() {
        build.env(
            "CARGO_TARGET_DIR",
            Path::new(env!("CARGO_MANIFEST_DIR")).join("target"),
        );
    }
    output(&mut build)?;
    let binary = isolated
        .path()
        .join("bin")
        .join(format!("wdes-native{}", std::env::consts::EXE_SUFFIX));
    output(Command::new(&binary).args(["rules", "validate"]))?;
    output(Command::new(&binary).args(["guide", "typeset"]))?;
    output(Command::new(&binary).args(["live", "--help"]))?;
    output(Command::new(&binary).args(["compare", "--help"]))?;
    ensure!(
        skill.join("references/workflows/DIRECTION.md").is_file(),
        "Missing art direction workflow"
    );
    ensure!(
        skill.join("references/workflows/COMPARE.md").is_file(),
        "Missing comparison workflow"
    );
    ensure!(
        skill.join("references/workflows/LIVE.md").is_file(),
        "Missing live workflow"
    );
    output(
        Command::new(&binary)
            .args(["rules", "validate-report-shape"])
            .arg(skill.join("assets/audit-example.json")),
    )?;
    let result: Value = parse_json(&output(
        Command::new(&binary)
            .args(["audit", "--project"])
            .arg(repo)
            .arg("--policy")
            .arg(repo.join("examples/minimal-policy.json"))
            .arg("--out")
            .arg(isolated.path().join("evidence")),
    )?)?;
    ensure!(
        result["decision"] == "eligible_for_scoped_review",
        "{result}"
    );
    println!(
        "Installed WDES {} and verified the packaged CLI and sample audit.",
        env!("CARGO_PKG_VERSION")
    );
    Ok(())
}
