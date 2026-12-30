use std::path::Path;
use std::process::{Command, Output};

use serde_json::{json, Value};
use wdes_native::util::{canonical, digest, parse_json, read_json, write_json};

fn repo() -> &'static Path {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .ancestors()
        .nth(5)
        .unwrap()
}

fn cli(args: &[&str], expected: i32) -> Output {
    let result = Command::new(env!("CARGO_BIN_EXE_wdes-native"))
        .args(args)
        .current_dir(repo())
        .output()
        .unwrap();
    assert_eq!(result.status.code(), Some(expected), "{args:?} {result:?}");
    result
}

#[test]
fn plugin_manifests_and_cli_have_one_version() {
    let plugin = repo().join("plugins/wdes");
    let manifest = read_json(&plugin.join("plugin.json")).unwrap();
    let compat = read_json(&plugin.join(".codex-plugin/plugin.json")).unwrap();
    let market = read_json(&repo().join(".agents/plugins/marketplace.json")).unwrap();
    let claude = read_json(&plugin.join(".claude-plugin/plugin.json")).unwrap();
    let claude_market = read_json(&repo().join(".claude-plugin/marketplace.json")).unwrap();
    assert_eq!(manifest["license"], "MIT");
    for key in ["name", "description", "version", "license"] {
        assert_eq!(manifest[key], compat[key]);
        assert_eq!(manifest[key], claude[key]);
    }
    assert_eq!(
        manifest["extensions"]["com.openai"]["interface"],
        compat["interface"]
    );
    for key in ["composerIcon", "logo"] {
        assert!(plugin
            .join(compat["interface"][key].as_str().unwrap())
            .is_file());
    }
    assert_eq!(claude_market["name"], market["name"]);
    assert_eq!(claude_market["plugins"][0]["name"], claude["name"]);
    assert_eq!(
        claude_market["plugins"][0]["source"],
        market["plugins"][0]["source"]["path"]
    );
    let version = env!("CARGO_PKG_VERSION");
    assert_eq!(manifest["version"], version);
    let readme = std::fs::read_to_string(repo().join("README.md")).unwrap();
    assert!(readme.contains(&format!("WDES {version},")));
    let log = std::fs::read_to_string(repo().join("CHANGELOG.md")).unwrap();
    assert_eq!(
        log.lines().find_map(|line| line.strip_prefix("## ")),
        Some(version)
    );
    assert_eq!(market["plugins"][0]["name"], manifest["name"]);
    assert_eq!(
        repo()
            .join(market["plugins"][0]["source"]["path"].as_str().unwrap())
            .canonicalize()
            .unwrap(),
        plugin.canonicalize().unwrap()
    );
    let skill = plugin
        .join(compat["skills"].as_str().unwrap())
        .join("wdes/SKILL.md");
    let text = std::fs::read_to_string(skill)
        .unwrap()
        .replace("\r\n", "\n");
    assert!(text.starts_with("---\nname: wdes\n") && text.contains(env!("CARGO_PKG_VERSION")));
}

#[test]
fn catalog_counts_and_legacy_reports() {
    let rules = parse_json(&cli(&["rules", "list", "--json"], 0).stdout).unwrap();
    let rows = rules.as_array().unwrap();
    assert_eq!(rows.len(), 96);
    for (prefix, count) in [
        ("GOV", 7),
        ("UI", 14),
        ("TOK", 4),
        ("UX", 18),
        ("A11Y", 20),
        ("RWD", 10),
        ("ENG", 14),
        ("PERF", 9),
    ] {
        assert_eq!(
            rows.iter()
                .filter(|r| r["id"].as_str().unwrap().starts_with(&format!("{prefix}-")))
                .count(),
            count
        );
    }
    let sample = "plugins/wdes/skills/wdes/assets/audit-example.json";
    for alias in ["validate-report", "validate-report-shape"] {
        cli(&["rules", alias, sample], 0);
    }
    let mut report = read_json(&repo().join(sample)).unwrap();
    report["findings"][0]["rule"] = json!("FAKE-001");
    report["findings"][0]["severity"] = json!([]);
    report["gates"][0]["status"] = json!("PASS");
    report["gates"][0]["evidence"] = json!("");
    let duplicate = report["gates"][0].clone();
    report["gates"].as_array_mut().unwrap().push(duplicate);
    let temp = tempfile::tempdir().unwrap();
    let file = temp.path().join("invalid.json");
    write_json(&file, &report).unwrap();
    let errors =
        String::from_utf8(cli(&["rules", "validate-report", file.to_str().unwrap()], 1).stderr)
            .unwrap();
    for field in [
        "findings[0].rule",
        "findings[0].severity",
        "gates[0].evidence",
        "gates[1].id: duplicate",
    ] {
        assert!(errors.contains(field), "{errors}");
    }
}

#[test]
fn localized_input_suggestions_follow_the_field_contract() {
    for (kind, outcome) in [("integer", "reject"), ("decimal", "accept")] {
        let output = cli(
            &[
                "number-cases",
                "--locale",
                "tr-TR",
                "--selector",
                "#budget",
                "--kind",
                kind,
            ],
            0,
        );
        let items = parse_json(&output.stdout).unwrap();
        assert_eq!(items.as_array().unwrap().len(), 5);
        assert_eq!(items[1]["locale"], "tr-TR");
        assert_eq!(items[2]["step"]["method"], "paste");
        assert_eq!(items[3]["suggested_outcome"], outcome);
        assert_eq!(items[4]["suggested_outcome"], "reject");
    }
    cli(
        &["number-cases", "--locale", "", "--selector", "#budget"],
        2,
    );
}

#[test]
fn schema_two_fingerprints_are_compatible() {
    let policy = read_json(&repo().join("examples/minimal-policy.json")).unwrap();
    // Recorded from a 2.2.0 run against the packaged sample.
    assert_eq!(
        canonical(&policy),
        "8d88c156a5c4fe3c69027118221d44afe3e85f3214503b90ab554a33fc6cd82e"
    );
    let sorted = r#"{"a":{"a":1e-05,"b":1e+16},"z":["ü",0.0001,1.0]}"#;
    assert_eq!(
        canonical(&json!({"z":["ü",0.0001,1.0],"a":{"b":1e16,"a":1e-5}})),
        digest(sorted.as_bytes())
    );
}

#[test]
fn a_byte_budget_cannot_pass_the_accessibility_gate() {
    let temp = tempfile::tempdir().unwrap();
    let mut policy = read_json(&repo().join("examples/minimal-policy.json")).unwrap();
    let budget = policy["gates"]["QG-06"].take();
    policy["gates"]["QG-06"] = json!({"not_applicable":"Outside sample"});
    policy["gates"]["QG-04"] = budget;
    let file = temp.path().join("misplaced.json");
    let bundle = temp.path().join("bundle");
    write_json(&file, &policy).unwrap();
    let file = file.to_str().unwrap();
    let out = bundle.to_str().unwrap();
    for args in [
        &["audit", "--project", ".", "--policy", file, "--out", out][..],
        &["check-policy", file],
        &["assess", out, "--policy", file],
        &["sarif", out, "--policy", file],
    ] {
        let error = parse_json(&cli(args, 2).stderr).unwrap();
        let message = error["error"].as_str().unwrap();
        assert!(
            message.contains("QG-04") && message.contains("budget"),
            "{error}"
        );
    }
    assert!(!bundle.exists());
}

#[test]
fn exit_codes_and_sarif_follow_reassessment() {
    let temp = tempfile::tempdir().unwrap();
    let mut policy = read_json(&repo().join("examples/minimal-policy.json")).unwrap();
    for (name, maximum, code) in [("pass", 4096, 0), ("block", 1, 1), ("missing", 0, 2)] {
        policy["gates"]["QG-06"]["checks"][0]["max_bytes"] = json!(maximum);
        let file = temp.path().join(format!("{name}.json"));
        let out = temp.path().join(name);
        write_json(&file, &policy).unwrap();
        let file = file.to_str().unwrap();
        let out = out.to_str().unwrap();
        cli(&["check-policy", file], 0);
        let result = cli(
            &["audit", "--project", ".", "--policy", file, "--out", out],
            code,
        );
        let assessed = cli(&["assess", out, "--policy", file], code);
        assert_eq!(result.stdout, assessed.stdout);
        let sarif: Value =
            parse_json(&cli(&["sarif", out, "--policy", file], code).stdout).unwrap();
        assert_eq!(sarif["version"], "2.1.0");
        let run = &sarif["runs"][0];
        assert_eq!(run["tool"]["driver"]["version"], env!("CARGO_PKG_VERSION"));
        assert_eq!(run["invocations"][0]["executionSuccessful"], code != 2);
        if code == 1 {
            assert_eq!(run["results"][0]["ruleId"], "PERF-002");
        }
    }
}

#[test]
#[cfg(unix)]
fn non_utf8_report_path_returns_json_error() {
    use std::os::unix::ffi::OsStrExt;
    let dir = tempfile::tempdir().unwrap();
    for page in ["page.html", "second.html"] {
        std::fs::write(dir.path().join(page), "<p>Text</p>").unwrap();
    }
    let out = Command::new(env!("CARGO_BIN_EXE_wdes-native"))
        .current_dir(dir.path())
        .args([
            "consistency",
            "--page",
            "page.html",
            "--page",
            "second.html",
            "--out",
        ])
        .arg(std::ffi::OsStr::from_bytes(b"report-\xff.html"))
        .output()
        .unwrap();
    assert_eq!(out.status.code(), Some(2));
    let error = parse_json(&out.stderr).unwrap();
    assert_eq!(error["decision"], "insufficient_evidence");
    assert!(error["error"].as_str().unwrap().contains("UTF-8"));
}

#[test]
#[cfg(unix)]
fn interrupt_cancels_the_running_command_and_discards_staging() {
    use std::{fs, thread, time::Duration};
    let dir = tempfile::tempdir().unwrap();
    let mut policy = read_json(&repo().join("examples/minimal-policy.json")).unwrap();
    policy["gates"]["QG-06"] = json!({"not_applicable":"Outside sample"});
    policy["gates"]["QG-01"] = json!({"checks":[{
        "id":"wait", "target":"fixture", "type":"command", "timeout":10,
        "argv":["/bin/sh","-c","echo $$ > ready; exec sleep 5"]
    }]});
    write_json(&dir.path().join("policy.json"), &policy).unwrap();
    let audit = Command::new(env!("CARGO_BIN_EXE_wdes-native"))
        .stderr(std::process::Stdio::piped())
        .current_dir(dir.path())
        .args([
            "audit",
            "--project",
            ".",
            "--policy",
            "policy.json",
            "--out",
            "report",
            "--run-commands",
        ])
        .spawn()
        .unwrap();
    let pid = (0..200)
        .find_map(|_| {
            thread::sleep(Duration::from_millis(20));
            fs::read_to_string(dir.path().join("ready"))
                .ok()?
                .trim()
                .parse::<i32>()
                .ok()
        })
        .expect("command did not start");
    // SAFETY: the process is our unreaped CLI child. Signal zero only tests for existence.
    assert_eq!(unsafe { libc::kill(audit.id() as i32, libc::SIGINT) }, 0);
    let stopped = audit.wait_with_output().unwrap();
    assert_eq!(stopped.status.code(), Some(2));
    assert_eq!(
        parse_json(&stopped.stderr).unwrap()["error"],
        "Audit cancelled"
    );
    assert_eq!(unsafe { libc::kill(pid, 0) }, -1);
    assert_eq!(fs::read_dir(dir.path()).unwrap().count(), 2);
}

#[test]
fn standards_cli_exposes_verification_without_design_sessions() {
    let menu = String::from_utf8(cli(&["--help"], 0).stdout).unwrap();
    for command in [
        "rules",
        "audit",
        "assess",
        "sarif",
        "journey",
        "consistency",
        "visual",
        "critique",
    ] {
        assert!(menu
            .lines()
            .any(|line| line.split_whitespace().next() == Some(command)));
    }
    for command in [
        "live",
        "live-poll",
        "studio",
        "refine",
        "identity",
        "preferences",
        "motion",
        "compare",
        "feedback",
    ] {
        let error = cli(&[command, "--help"], 2);
        assert!(
            String::from_utf8_lossy(&error.stderr).contains("unrecognized subcommand"),
            "{command}"
        );
    }
}
