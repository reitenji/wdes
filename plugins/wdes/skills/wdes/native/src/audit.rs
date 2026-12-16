use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::Instant;

use anyhow::{ensure, Context as _, Result};
use chrono::Utc;
use serde_json::{json, Map, Value};

use crate::engines::{run_engine, Context};
use crate::evidence::{assess, policy_checks};
use crate::util::{canonical, digest, write_json};
use crate::STANDARD;

static CANCELLED: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

/// Install only in the audit CLI, never in a library caller's process.
#[cfg(unix)]
pub fn listen_for_cancellation() -> Result<()> {
    extern "C" fn cancel(_: libc::c_int) {
        CANCELLED.store(true, std::sync::atomic::Ordering::Relaxed);
    }
    for signal in [libc::SIGINT, libc::SIGTERM, libc::SIGHUP] {
        // SAFETY: the handler only stores a lock-free atomic flag. Cleanup runs in execute.
        if unsafe { libc::signal(signal, cancel as *const () as libc::sighandler_t) }
            == libc::SIG_ERR
        {
            return Err(std::io::Error::last_os_error().into());
        }
    }
    Ok(())
}

pub(crate) fn cancelled() -> bool {
    CANCELLED.load(std::sync::atomic::Ordering::Relaxed)
}

fn files(dir: &Path) -> Result<BTreeSet<PathBuf>> {
    fs::read_dir(dir)?.map(|entry| Ok(entry?.path())).collect()
}

fn execute_check(
    project: &Path,
    bundle: &Path,
    gate: &str,
    check: &Value,
    allow_commands: bool,
) -> Result<Value> {
    let id = check["id"].as_str().context("Missing check ID")?;
    let mut ctx = Context {
        id,
        bundle,
        commands: Vec::new(),
        gaps: Vec::new(),
        allow_commands,
        timeout: crate::policy::timeout(check)?,
        measurements: None,
    };
    let before = files(bundle)?;
    let started = Instant::now();
    let (tool, version, findings) = match run_engine(check, project, &mut ctx) {
        Ok(result) => result,
        Err(error) => {
            ctx.gaps.push(format!("{error:#}"));
            (
                check["type"].as_str().unwrap_or_default().to_owned(),
                "unavailable".to_owned(),
                Vec::new(),
            )
        }
    };
    let mut artifacts = Map::new();
    for path in files(bundle)?.difference(&before) {
        ensure!(
            path.symlink_metadata()?.is_file(),
            "Unexpected artifact {}",
            path.display()
        );
        let name = path
            .file_name()
            .and_then(|s| s.to_str())
            .context("Invalid artifact name")?;
        artifacts.insert(name.to_owned(), json!(digest(&fs::read(path)?)));
    }
    let state = if ctx.gaps.is_empty() {
        "complete"
    } else {
        "incomplete"
    };
    let mut record = json!({
        "id":id, "gate":gate,"type":check["type"],"target":check["target"],"tool":tool,"version":version,
        "state":state,"detail":ctx.gaps.join("; "),"findings":findings,
        "seconds":(started.elapsed().as_secs_f64()*10000.0).round()/10000.0,
        "commands":ctx.commands,"artifacts":artifacts
    });
    if let Some(metrics) = ctx.measurements {
        record["measurements"] = metrics;
    }
    let path = bundle.join(format!("{id}.json"));
    write_json(&path, &record)?;
    Ok(json!({"id":id,"sha256":digest(&fs::read(path)?)}))
}

/// Publish only a complete, independently reassessed bundle. A failed run
/// drops its staging directory without changing any previous evidence.
pub fn audit(
    project: &Path,
    policy: &Value,
    out: &Path,
    baseline: Option<&Path>,
    allow_commands: bool,
) -> Result<Value> {
    let checks = policy_checks(policy)?;
    let project = project.canonicalize().context("Cannot open project")?;
    ensure!(project.is_dir(), "Project must be a directory");
    let out = std::path::absolute(out)?;
    ensure!(
        !out.try_exists()?,
        "Choose a new evidence directory; existing runs are immutable"
    );
    let parent = out.parent().context("Missing output parent")?;
    fs::create_dir_all(parent)?;
    let staging = tempfile::Builder::new()
        .prefix(".wdes-")
        .tempdir_in(parent)?;
    let bundle = staging.path().join("bundle");
    fs::create_dir(&bundle)?;
    let mut rows = Vec::new();
    for (gate, check) in checks {
        ensure!(!cancelled(), "Audit cancelled");
        rows.push(execute_check(
            &project,
            &bundle,
            gate,
            check,
            allow_commands,
        )?);
    }
    ensure!(!cancelled(), "Audit cancelled");
    let revision = Command::new("git")
        .args(["rev-parse", "HEAD"])
        .current_dir(&project)
        .output()
        .ok()
        .filter(|v| v.status.success())
        .map(|v| String::from_utf8_lossy(&v.stdout).trim().to_owned());
    write_json(
        &bundle.join("run.json"),
        &json!({
            "schema":2,"standard":STANDARD,"project":policy["project"],"scope":policy["scope"],
            "revision":revision,"policy":canonical(policy),"records":rows,"created":Utc::now().to_rfc3339()
        }),
    )?;
    write_json(&bundle.join("policy.json"), policy)?;
    let result = assess(&bundle, policy, baseline)?;
    write_json(&bundle.join("assessment.json"), &result)?;
    ensure!(!out.try_exists()?, "Evidence directory already exists");
    ensure!(!cancelled(), "Audit cancelled");
    fs::rename(&bundle, &out).context("Cannot publish evidence")?;
    Ok(result)
}

pub fn sarif(result: &Value) -> Value {
    let mut rows = Vec::new();
    for finding in result["findings"].as_array().into_iter().flatten() {
        let first = &finding["sources"][0];
        let rule = finding["rule"]
            .as_str()
            .unwrap_or_else(|| first["native"].as_str().unwrap_or_default());
        let level = if first["confidence"] == "suspected" {
            "note"
        } else {
            "warning"
        };
        let location = format!(
            "{} {}",
            finding["location"].as_str().unwrap_or_default(),
            finding["anchor"].as_str().unwrap_or_default()
        );
        rows.push(json!({
            "ruleId":rule,"level":level,"message":{"text":first["message"]},
            "partialFingerprints":{"wdes/v2":finding["fingerprint"]},
            "locations":[{"logicalLocations":[{"fullyQualifiedName":location}]}],
            "properties":{"origin":finding["origin"],"sources":finding["sources"]}
        }));
    }
    json!({"version":"2.1.0","runs":[{
        "tool":{"driver":{"name":"WDES","version":env!("CARGO_PKG_VERSION")}},
        "invocations":[{"executionSuccessful":result["incomplete"]==json!([])}],"results":rows
    }]})
}
