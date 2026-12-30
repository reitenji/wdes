//! Scoped checks and their raw evidence. Only explicitly authorized checks run project commands.
use std::collections::{BTreeSet, HashSet};
use std::fs::{self, File};
use std::io::{Seek, Write};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::Duration;

use anyhow::{bail, ensure, Context as _, Result};
use glob::Pattern;
use serde_json::{json, Value};
use wait_timeout::ChildExt;

use crate::util::{digest, inside, nonempty, parse_json, read_json};

pub struct Context<'a> {
    pub id: &'a str,
    pub bundle: &'a Path,
    pub commands: Vec<Value>,
    pub gaps: Vec<String>,
    pub allow_commands: bool,
    pub timeout: u64,
    pub measurements: Option<Value>,
}

type EngineOutput = (String, String, Vec<Value>);

fn executable(name: &str, root: &Path) -> Result<PathBuf> {
    which::which_in(name, std::env::var_os("PATH"), root)
        .with_context(|| format!("Cannot identify command executable: {name}"))
}

pub fn execute(
    argv: &[String],
    cwd: &Path,
    ctx: &mut Context<'_>,
    label: &str,
    stdin: Option<&[u8]>,
) -> Result<(i32, PathBuf)> {
    ensure!(
        !argv.is_empty() && argv.iter().all(|s| !s.trim().is_empty()),
        "Use a nonempty command argument array"
    );
    let key = format!("{}-{label}", ctx.id);
    let stdout = ctx.bundle.join(format!("{key}.out"));
    let stderr = ctx.bundle.join(format!("{key}.err"));
    // A pipe write could block the timeout if the child never reads its input.
    let input = if let Some(bytes) = stdin {
        let mut file = tempfile::tempfile()?;
        file.write_all(bytes)?;
        file.rewind()?;
        Stdio::from(file)
    } else {
        Stdio::null()
    };
    let mut command = Command::new(executable(&argv[0], cwd)?);
    command
        .args(&argv[1..])
        .current_dir(cwd)
        .stdin(input)
        .stdout(File::create_new(&stdout)?)
        .stderr(File::create_new(&stderr)?);
    #[cfg(unix)]
    {
        use std::os::unix::process::CommandExt;
        command.process_group(0);
    }
    ensure!(!crate::audit::cancelled(), "Audit cancelled");
    let mut child = command.spawn()?;
    let deadline = std::time::Instant::now() + Duration::from_secs(ctx.timeout);
    let status = loop {
        if crate::audit::cancelled() {
            break Err(std::io::Error::new(
                std::io::ErrorKind::Interrupted,
                "Audit cancelled",
            ));
        }
        let remaining = deadline.saturating_duration_since(std::time::Instant::now());
        match child.wait_timeout(remaining.min(Duration::from_millis(100))) {
            Ok(None) if !remaining.is_zero() => continue,
            result => break result,
        }
    };
    let timed_out = matches!(status, Ok(None));
    let status = match status {
        Ok(Some(status)) => status,
        result => {
            #[cfg(unix)]
            {
                // SAFETY: process_group(0) gives this unreaped child its own group.
                unsafe {
                    libc::killpg(child.id() as libc::pid_t, libc::SIGKILL);
                }
            }
            let _ = child.kill();
            let status = child.wait()?;
            result?;
            status
        }
    };
    #[cfg(unix)]
    let code = {
        use std::os::unix::process::ExitStatusExt;
        status
            .code()
            .unwrap_or_else(|| -status.signal().unwrap_or(1))
    };
    #[cfg(not(unix))]
    let code = status.code().unwrap_or(-1);
    let mut record = json!({
        "argv": argv, "exit": code, "stdout": format!("{key}.out"), "stderr": format!("{key}.err")
    });
    if timed_out {
        record["timeout"] = json!(true);
    }
    ctx.commands.push(record);
    ensure!(!timed_out, "{label} exceeded {} seconds", ctx.timeout);
    Ok((code, stdout))
}

fn strings(value: &Value) -> Result<Vec<&str>> {
    let items = value.as_array().context("Expected an array")?;
    ensure!(!items.is_empty(), "Expected a nonempty array");
    items
        .iter()
        .map(|item| {
            item.as_str()
                .filter(|s| !s.trim().is_empty())
                .context("Expected a nonempty string")
        })
        .collect()
}

struct Source<'a> {
    name: &'a str,
    path: PathBuf,
}

fn file_list<'a>(root: &Path, check: &'a Value) -> Result<Vec<Source<'a>>> {
    let mut seen = HashSet::new();
    let mut files = Vec::new();
    for name in strings(&check["files"])? {
        let path = inside(root, name)?;
        ensure!(seen.insert(path.clone()), "Repeated file: {name}");
        ensure!(path.is_file(), "Missing file: {name}");
        files.push(Source { name, path });
    }
    Ok(files)
}

fn project_issue(
    rule: Option<&str>,
    native: &str,
    location: &str,
    message: &str,
    anchor: &str,
) -> Value {
    json!({
        "rule": rule, "native": native, "location": location, "message": message,
        "anchor": anchor, "severity": "high", "confidence": "confirmed", "domain": "project"
    })
}

pub fn run_engine(check: &Value, root: &Path, ctx: &mut Context<'_>) -> Result<EngineOutput> {
    let target = check["target"]
        .as_str()
        .context("Expected a check target")?;
    match check["type"].as_str() {
        Some("browser") => crate::browser::browser_check(check, root, ctx),
        Some("command") => {
            ensure!(
                ctx.allow_commands,
                "Project command requires --run-commands"
            );
            let argv: Vec<String> = strings(&check["argv"])?
                .into_iter()
                .map(str::to_owned)
                .collect();
            let program = executable(&argv[0], root)?;
            let (code, _) = execute(&argv, root, ctx, "command", None)?;
            ensure!(code == 0, "Command returned {code}; inspect stderr/stdout");
            Ok((argv[0].clone(), digest(&fs::read(program)?), Vec::new()))
        }
        Some("review") => review(check, root, ctx, target),
        Some("architecture") => architecture(check, root, ctx),
        Some("budget") => budget(check, root, ctx, target),
        Some("tokens") => tokens(check, root, ctx),
        Some("impeccable") => impeccable(check, root, ctx, target),
        _ => bail!("Unknown adapter"),
    }
}

fn review(check: &Value, root: &Path, ctx: &Context<'_>, target: &str) -> Result<EngineOutput> {
    let path = inside(
        root,
        check["file"].as_str().context("Expected a review file")?,
    )?;
    let bytes = fs::read(path)?;
    let record = parse_json(&bytes)?;
    let output = review_output(check, &record, target)?;
    let mut expected = json!({});
    for file in file_list(root, check)? {
        expected[file.name] = json!(digest(&fs::read(file.path)?));
    }
    ensure!(
        record["files"] == expected,
        "Reviewed file contents differ from the current scope"
    );
    let mut copy = File::create_new(ctx.bundle.join(format!("{}-review.json", ctx.id)))?;
    copy.write_all(&bytes)?;
    Ok(output)
}

pub(crate) fn review_output(check: &Value, record: &Value, target: &str) -> Result<EngineOutput> {
    let reviewer = check["reviewer"]
        .as_str()
        .filter(|s| !s.trim().is_empty())
        .context("A named reviewer is required")?;
    ensure!(
        record["target"] == target && record["reviewer"] == reviewer,
        "Review record lacks matching reviewer or target"
    );
    let observation = record["observation"]
        .as_str()
        .filter(|s| !s.trim().is_empty())
        .context("Review record needs an observation")?;
    let revision = record["revision"]
        .as_str()
        .filter(|s| !s.trim().is_empty())
        .context("Review record needs a revision label")?;
    let findings = match record["decision"].as_str() {
        Some("accept") => Vec::new(),
        Some("reject") => vec![project_issue(
            None,
            "review-rejected",
            target,
            observation,
            "",
        )],
        _ => bail!("Review decision must be accept or reject"),
    };
    Ok((
        format!("human review / {reviewer}"),
        revision.into(),
        findings,
    ))
}

fn architecture(check: &Value, root: &Path, ctx: &mut Context<'_>) -> Result<EngineOutput> {
    let staging = ctx
        .bundle
        .parent()
        .context("Missing staging directory")?
        .canonicalize()?;
    let generated = staging.strip_prefix(root).ok();
    if let Some(dir) = generated {
        ctx.measurements = Some(json!({"staging":dir.to_str().context("Invalid staging path")?}));
    }
    let findings = architecture_findings(check, generated, |name, argv| {
        let (code, out) = execute(argv, root, ctx, name, None)?;
        ensure!(code == 0, "Cannot determine changes against project base");
        Ok(fs::read_to_string(out)?)
    })?;
    Ok(("WDES git scope".into(), "2".into(), findings))
}

pub(crate) fn architecture_findings(
    check: &Value,
    generated: Option<&Path>,
    mut output: impl FnMut(&str, &[String]) -> Result<String>,
) -> Result<Vec<Value>> {
    if let Some(dir) = generated {
        ensure!(
            dir.components()
                .all(|part| matches!(part, std::path::Component::Normal(_)))
                && dir
                    .file_name()
                    .and_then(|n| n.to_str())
                    .is_some_and(|name| name.starts_with(".wdes-")),
            "Invalid project-relative staging directory"
        );
    }
    let base = check["base"]
        .as_str()
        .filter(|s| !s.trim().is_empty() && !s.starts_with('-'))
        .context("Specify a base commit")?;
    let mut patterns = Vec::new();
    for pattern in strings(&check["protected"])? {
        // Match the original path policy: all stars can cross a slash.
        let mut pattern = pattern.to_owned();
        while pattern.contains("**") {
            pattern = pattern.replace("**", "*");
        }
        patterns.push(Pattern::new(&pattern)?);
    }
    let mut changed = BTreeSet::new();
    // A worktree edit can mask a different version already staged for commit.
    let diff = |cached: bool| {
        let mut args = vec![
            "git",
            "diff",
            "--relative",
            "--no-renames",
            "--name-only",
            "-z",
        ];
        if cached {
            args.push("--cached");
        }
        args.extend([base, "--"]);
        args
    };
    for (name, args) in [
        ("diff", diff(false)),
        ("staged", diff(true)),
        (
            "untracked",
            vec!["git", "ls-files", "--others", "--exclude-standard", "-z"],
        ),
    ] {
        let argv: Vec<_> = args.into_iter().map(str::to_owned).collect();
        for path in output(name, &argv)?.split('\0').filter(|p| !p.is_empty()) {
            if name == "untracked" && generated.is_some_and(|dir| Path::new(path).starts_with(dir))
            {
                continue;
            }
            if patterns.iter().any(|p| p.matches(path)) {
                changed.insert(path.to_owned());
            }
        }
    }
    let findings = changed
        .iter()
        .map(|file| {
            project_issue(
                Some("ENG-003"),
                "protected-path",
                file,
                &format!("Changed protected file: {file}"),
                "",
            )
        })
        .collect();
    Ok(findings)
}

fn budget(check: &Value, root: &Path, ctx: &mut Context<'_>, target: &str) -> Result<EngineOutput> {
    let maximum = check["max_bytes"]
        .as_u64()
        .filter(|n| *n > 0)
        .context("A positive project byte budget is required")?;
    let mut sizes = json!({});
    let mut total = 0u64;
    for file in file_list(root, check)? {
        let size = file.path.metadata()?.len();
        sizes[file.name] = json!(size);
        total = total
            .checked_add(size)
            .context("Total byte size overflow")?;
    }
    ctx.measurements = Some(json!({"bytes": sizes, "total_bytes": total, "budget": maximum}));
    let findings = budget_findings(target, total, maximum);
    Ok(("WDES byte budget".into(), "1".into(), findings))
}

pub(crate) fn budget_findings(target: &str, total: u64, maximum: u64) -> Vec<Value> {
    let mut findings = Vec::new();
    if total > maximum {
        findings.push(project_issue(
            Some("PERF-002"),
            "asset-bytes",
            target,
            &format!("{total} bytes exceeds approved {maximum}"),
            "",
        ));
    }
    findings
}

fn extension(file: &Source<'_>) -> String {
    Path::new(file.name)
        .extension()
        .and_then(|ext| ext.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase()
}

fn tokens(check: &Value, root: &Path, ctx: &mut Context<'_>) -> Result<EngineOutput> {
    let files = file_list(root, check)?;
    let properties = check["properties"]
        .as_object()
        .context("Expected property allow-lists")?;
    ensure!(
        !properties.is_empty()
            && properties.values().all(|values| strings(values).is_ok())
            && files.iter().all(|file| extension(file) == "css"),
        "Token check needs CSS files and per-property approved values"
    );
    let argv = [
        "node".into(),
        "-e".into(),
        include_str!("../../scripts/tokens.cjs").into(),
    ];
    let (code, out) = execute(
        &argv,
        root,
        ctx,
        "tokens",
        Some(&serde_json::to_vec(check)?),
    )?;
    ensure!(
        code == 0,
        "CSS parsing failed or project PostCSS unavailable"
    );
    let data = read_json(&out)?;
    let version = data["version"]
        .as_str()
        .context("Expected PostCSS version")?;
    let checked = data["checked"]
        .as_u64()
        .context("Missing declaration count")?;
    ctx.measurements = Some(json!({"checked":checked}));
    if checked == 0 {
        ctx.gaps
            .push("No CSS declarations matched the configured properties".into());
    }
    Ok((
        "PostCSS / WDES tokens".into(),
        format!("{version}/2"),
        token_findings(&data)?,
    ))
}

pub(crate) fn token_findings(data: &Value) -> Result<Vec<Value>> {
    let mut findings = Vec::new();
    for item in data["findings"]
        .as_array()
        .context("Expected token findings")?
    {
        let file = item["file"].as_str().context("Expected CSS source")?;
        let message = item["message"].as_str().context("Expected token message")?;
        let anchor = item["anchor"].as_str().context("Expected token anchor")?;
        let line = item["line"].as_u64().context("Expected CSS line")?;
        findings.push(project_issue(
            Some("UI-004"),
            "token-value",
            file,
            &format!("Line {line}: {message}"),
            anchor,
        ));
    }
    Ok(findings)
}

const ENGINE_HASHES: &[&str] = &[
    "04bf9aec5d6718aac12c67576d693fee6c7e1b72c6fa98248ab27a69c18d1f34",
    "3bce91eaf57f9a1a6395e745236fe5a3238ba6c122098e5a66bcf2cfd511f7e2",
    "51a8991b6326c714051179a87319061be06a78cfb1952b6fb09fb6793ae35a09",
    "a11f6e63263cb2f8e7500aea6c1f9a46194a7ed305c2c22054f166c019fb8334",
    "e1c43dcb3affab0c6a06e37ecdba4a81f10f05b904ae918164636542901e1bd8",
];

fn impeccable(
    check: &Value,
    root: &Path,
    ctx: &mut Context<'_>,
    target: &str,
) -> Result<EngineOutput> {
    let files = file_list(root, check)?;
    ensure!(
        files.iter().all(|file| matches!(
            extension(file).as_str(),
            "css" | "html" | "tsx" | "jsx" | "vue" | "svelte"
        )),
        "Unsupported static scan target"
    );
    let binary = PathBuf::from(
        std::env::var_os("WDES_IMPECCABLE_BIN")
            .context("Pinned Impeccable engine binary unavailable")?,
    )
    .canonicalize()?;
    ensure!(
        ENGINE_HASHES.contains(&digest(&fs::read(&binary)?).as_str()),
        "Pinned Impeccable engine checksum mismatch"
    );
    let mut argv = vec![
        binary.display().to_string(),
        "detect".into(),
        "--no-config".into(),
        "--sarif".into(),
    ];
    argv.extend(files.iter().map(|file| file.path.display().to_string()));
    let (code, out) = execute(&argv, root, ctx, "impeccable", None)?;
    let findings = scanner_findings(code, &read_json(&out)?, target)?;
    Ok(("Impeccable".into(), "0.1.35".into(), findings))
}

fn scanner_findings(code: i32, data: &Value, target: &str) -> Result<Vec<Value>> {
    ensure!(
        matches!(code, 0 | 2),
        "Impeccable scan failed (exit {code})"
    );
    let run = &data["runs"][0];
    let results = run["results"]
        .as_array()
        .context("Missing Impeccable results")?;
    ensure!(
        data["version"] == "2.1.0"
            && data["runs"].as_array().is_some_and(|runs| runs.len() == 1)
            && run["tool"]["driver"]["name"] == "impeccable"
            && run["invocations"]
                .as_array()
                .is_some_and(|items| items.len() == 1)
            && run["invocations"][0]["executionSuccessful"] == true
            && (code == 0 || !results.is_empty()),
        "Incomplete or inconsistent Impeccable SARIF"
    );
    let mut findings = Vec::new();
    for entry in results {
        let physical = &entry["locations"][0]["physicalLocation"];
        let location = physical["artifactLocation"]["uri"]
            .as_str()
            .unwrap_or(target);
        let native = &entry["ruleId"];
        let message = entry["message"]["text"]
            .as_str()
            .context("Missing scanner message")?;
        ensure!(
            nonempty(native) && !location.trim().is_empty() && !message.trim().is_empty(),
            "Incomplete finding"
        );
        let line = physical["region"]["startLine"]
            .as_u64()
            .map(|v| v.to_string())
            .unwrap_or_default();
        findings.push(json!({
            "rule": null, "native": native, "location": location, "message": message,
            "anchor": format!("{line}:{message}"), "severity": "low",
            "confidence": "suspected", "domain": "advisory"
        }));
    }
    Ok(findings)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scanner_failure_or_missing_results_cannot_pass() {
        let mut scan = json!({"version":"2.1.0", "runs":[{
            "tool":{"driver":{"name":"impeccable"}},
            "invocations":[{"executionSuccessful":true}], "results":[]
        }]});
        assert!(scanner_findings(0, &scan, "demo").unwrap().is_empty());
        assert!(scanner_findings(1, &scan, "demo").is_err());
        assert!(scanner_findings(2, &scan, "demo").is_err());
        assert!(scanner_findings(0, &json!({"runs":[]}), "demo").is_err());
        scan["runs"][0]["results"] = json!([{"ruleId":"test", "message":{"text":"Check spacing"}}]);
        let found = scanner_findings(2, &scan, "demo").unwrap();
        assert_eq!(found[0]["domain"], "advisory");
        assert_eq!(found[0]["location"], "demo");
        scan["runs"][0]["invocations"][0]["executionSuccessful"] = json!(false);
        assert!(scanner_findings(0, &scan, "demo").is_err());
    }
}
