use std::collections::BTreeMap;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

use anyhow::{ensure, Context, Result};
use serde_json::json;

#[derive(clap::Args)]
pub struct Preferences {
    /// A project-local store. Reading it for the first time creates no files.
    #[arg(long, default_value = ".")]
    project: PathBuf,
    /// Record an explicit choice, such as typeset:editorial. Repeat for more votes.
    #[arg(long, conflicts_with = "reset")]
    vote: Vec<String>,
    /// Clear only this project's WDES preference counts.
    #[arg(long)]
    reset: bool,
}

// This finite vocabulary keeps page text and custom CSS out of project memory.
fn known(key: &str) -> bool {
    matches!(
        key.split_once(':'),
        Some((
            "identity",
            "editorial" | "utility" | "craft" | "expressive" | "neutral" | "technical"
        )) | Some((
            "typeset",
            "compact"
                | "editorial"
                | "display"
                | "crisp"
                | "strong"
                | "open"
                | "reading"
                | "spacious"
        )) | Some(("layout", "compact" | "balanced" | "airy"))
            | Some((
                "colorize",
                "accent" | "tint" | "solid" | "soft" | "tinted" | "contrast"
            ))
            | Some(("wrap", "natural" | "pretty" | "balance"))
    )
}

fn store(root: &Path) -> Result<PathBuf> {
    ensure!(root.is_dir(), "Supply a project directory");
    let base = root.canonicalize()?;
    let dir = base.join(".wdes");
    match dir.symlink_metadata() {
        Ok(meta) => ensure!(
            meta.is_dir() && dir.canonicalize()? == dir,
            "Expected a local .wdes directory"
        ),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
        Err(e) => return Err(e.into()),
    }
    Ok(dir.join("preferences.json"))
}

pub fn preference_scores(root: &Path) -> Result<BTreeMap<String, u32>> {
    let file = store(root)?;
    match file.symlink_metadata() {
        Ok(meta) => ensure!(
            meta.is_file() && meta.len() <= 4096,
            "Expected a regular preferences file under 4 KiB"
        ),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(BTreeMap::new()),
        Err(e) => return Err(e.into()),
    }
    let data = crate::util::read_json(&file)?;
    ensure!(
        data["version"] == 1 && data.as_object().is_some_and(|m| m.len() == 2),
        "Unrecognized preferences file"
    );
    let scores: BTreeMap<String, u32> = serde_json::from_value(data["votes"].clone())?;
    ensure!(
        scores.iter().all(|(k, v)| known(k) && *v > 0),
        "Unrecognized preference or count"
    );
    Ok(scores)
}

pub fn preferences(args: Preferences) -> Result<()> {
    ensure!(
        args.vote.iter().all(|key| known(key)),
        "Unsupported preference. Use a named built-in choice or identity."
    );
    let file = store(&args.project)?;
    let dir = file.parent().context("Missing preferences directory")?;
    let writing = !args.vote.is_empty() || args.reset;
    // A lock prevents competing CLI or Live sessions from silently losing votes.
    let _lock = if writing && (!args.vote.is_empty() || dir.exists()) {
        fs::create_dir_all(dir)?;
        // Lock the stable directory, since saving replaces the preferences file.
        // The OS releases the lock even if the writer dies without running Drop.
        #[cfg(unix)]
        let lock = fs::File::open(dir)?;
        #[cfg(not(unix))]
        let lock = fs::OpenOptions::new()
            .read(true)
            .write(true)
            .create(true)
            .truncate(false)
            .open(dir.join(".preferences.lock"))?;
        lock.try_lock()
            .context("Preferences are locked. Check for another WDES session.")?;
        Some(lock)
    } else {
        None
    };
    let mut votes = preference_scores(&args.project)?;
    for key in args.vote {
        let count = votes.entry(key).or_default();
        *count = count.checked_add(1).context("Vote count overflow")?;
    }
    if args.reset && file.exists() {
        fs::remove_file(&file)?;
        votes.clear();
    }
    let data = json!({"version":1, "votes":votes});
    if writing && !args.reset {
        let mut temp = tempfile::NamedTempFile::new_in(dir)?;
        writeln!(temp, "{}", serde_json::to_string_pretty(&data)?)?;
        temp.as_file().sync_all()?;
        temp.persist(&file)?;
    }
    println!("{data}");
    Ok(())
}
