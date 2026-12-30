use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

use anyhow::Result;
use serde_json::{json, Value};
use tempfile::TempDir;
use wdes_native::audit::{audit, sarif};
use wdes_native::evidence::{assess, policy_checks};
use wdes_native::util::{canonical, digest, read_json, write_json};

const CLI: &str = env!("CARGO_BIN_EXE_wdes-native");

struct Fixture {
    dir: TempDir,
    project: PathBuf,
    policy: Value,
    gate: &'static str,
}

impl Fixture {
    fn new() -> Result<Self> {
        Self::for_gate("QG-06")
    }

    fn for_gate(gate: &'static str) -> Result<Self> {
        let dir = tempfile::tempdir()?;
        let project = dir.path().join("project");
        fs::create_dir(&project)?;
        fs::write(project.join("app.css"), ".ok {}\n")?;
        let mut policy = json!({"project":"demo","scope":"settings","gates":{}});
        for i in 1..=7 {
            policy["gates"][format!("QG-{i:02}")] = json!({"not_applicable":"Outside sample"});
        }
        policy["gates"][gate] = json!({"checks":[{
            "id":"size","type":"budget","target":"app stylesheet","files":["app.css"],"max_bytes":8
        }]});
        Ok(Self {
            dir,
            project,
            policy,
            gate,
        })
    }

    fn check(&mut self) -> &mut Value {
        &mut self.policy["gates"][self.gate]["checks"][0]
    }

    fn run(&self, name: &str, baseline: Option<&Path>, commands: bool) -> Result<(Value, PathBuf)> {
        let out = self.dir.path().join(name);
        let result = audit(&self.project, &self.policy, &out, baseline, commands)?;
        Ok((result, out))
    }
}

#[test]
fn budget_origin_and_reassessment_use_the_verified_baseline() -> Result<()> {
    let mut f = Fixture::new()?;
    f.policy["allow_existing_noncritical"] = json!(true);
    let (clean, base) = f.run("clean", None, false)?;
    assert_eq!(clean["decision"], "eligible_for_scoped_review");
    fs::write(f.project.join("app.css"), "more than eight bytes")?;
    let (bad, current) = f.run("changed", Some(&base), false)?;
    assert_eq!(bad["decision"], "blocked");
    assert_eq!(bad["findings"][0]["origin"], "new");
    assert_eq!(bad["gates"]["QG-06"], "FAIL");
    assert_eq!(
        assess(&current, &f.policy, None)?["findings"][0]["origin"],
        "unknown"
    );
    let (same, _) = f.run("same", Some(&current), false)?;
    assert_eq!(same["findings"][0]["origin"], "existing");
    assert_eq!(same["decision"], "eligible_for_scoped_review");
    fs::write(base.join("size.json"), "{}")?;
    assert!(assess(&current, &f.policy, Some(&base)).is_err());
    f.check()["target"] = json!("different");
    assert!(f.run("mismatch", Some(&current), false).is_err());
    assert!(!f.dir.path().join("mismatch").exists());
    Ok(())
}

#[test]
fn reassessment_rejects_a_changed_or_missing_bundled_policy() -> Result<()> {
    let f = Fixture::new()?;
    let (_, bundle) = f.run("run", None, false)?;
    let path = bundle.join("policy.json");
    let mut changed = f.policy.clone();
    changed["scope"] = json!("unrelated");
    fs::write(&path, serde_json::to_vec(&changed)?)?;
    assert!(assess(&bundle, &f.policy, None).is_err());
    fs::remove_file(path)?;
    assert!(assess(&bundle, &f.policy, None).is_err());
    Ok(())
}

#[test]
fn rejects_missing_records_changed_policies_and_overwrites() -> Result<()> {
    let mut f = Fixture::new()?;
    let (_, bundle) = f.run("run", None, false)?;
    assert!(f.run("run", None, false).is_err());
    let mut manifest = read_json(&bundle.join("run.json"))?;
    manifest["records"] = json!([]);
    fs::write(bundle.join("run.json"), serde_json::to_vec(&manifest)?)?;
    assert!(assess(&bundle, &f.policy, None).is_err());
    let (_, clean) = f.run("clean", None, false)?;
    f.policy["scope"] = json!("other");
    assert!(assess(&clean, &f.policy, None).is_err());
    f.policy["scope"] = json!("settings");
    fs::write(clean.join("size.json"), "{}")?;
    assert!(assess(&clean, &f.policy, None).is_err());
    for invalid in [
        json!({}),
        json!({"gates":[{"id":"QG-01","status":"PASS","evidence":"looks good"}]}),
    ] {
        fs::write(bundle.join("run.json"), serde_json::to_vec(&invalid)?)?;
        assert!(assess(&bundle, &f.policy, None).is_err());
    }
    let check = f.check().clone();
    f.policy["gates"]["QG-06"]["checks"] = json!([check, check]);
    assert!(policy_checks(&f.policy).is_err());
    Ok(())
}

#[test]
fn commands_require_authorization_and_retain_their_artifacts() -> Result<()> {
    let mut f = Fixture::for_gate("QG-01")?;
    f.check()["type"] = json!("command");
    f.check()["argv"] = json!(["git", "--version"]);
    let (denied, out) = f.run("denied", None, false)?;
    assert_eq!(denied["decision"], "insufficient_evidence");
    assert_eq!(denied["gates"]["QG-01"], "NOT RUN");
    assert!(!out.join("size-command.out").exists());
    let (success, out) = f.run("allowed", None, true)?;
    assert_eq!(success["decision"], "eligible_for_scoped_review");
    let record = read_json(&out.join("size.json"))?;
    assert_eq!(record["commands"][0]["stdout"], "size-command.out");
    assert_eq!(record["commands"][0]["stderr"], "size-command.err");
    assert_eq!(record["commands"][0]["exit"], 0);
    assert!(fs::read_to_string(out.join("size-command.out"))?.contains("git version"));
    fs::write(out.join("size-command.out"), "tampered")?;
    assert!(assess(&out, &f.policy, None).is_err());
    for (name, argv) in [
        ("missing", json!(["definitely-nonexistent-wdes"])),
        ("failed", json!(["git", "--unknown-wdes-option"])),
        ("invalid", json!("git --version")),
    ] {
        f.check()["argv"] = argv;
        let (result, _) = f.run(name, None, true)?;
        assert_eq!(result["decision"], "insufficient_evidence");
    }
    Ok(())
}

#[test]
fn timeout_preserves_diagnostic_record() -> Result<()> {
    let mut f = Fixture::for_gate("QG-01")?;
    f.check()["type"] = json!("command");
    f.check()["timeout"] = json!(1);
    #[cfg(unix)]
    let argv = json!(["sleep", "4"]);
    #[cfg(windows)]
    let argv = json!([
        "powershell.exe",
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "Start-Sleep -Seconds 4"
    ]);
    f.check()["argv"] = argv;
    let (result, out) = f.run("timeout", None, true)?;
    assert_eq!(result["decision"], "insufficient_evidence");
    assert_eq!(
        read_json(&out.join("size.json"))?["commands"][0]["timeout"],
        true
    );
    Ok(())
}

#[test]
fn sarif_reports_a_blocker_alongside_incomplete_checks() -> Result<()> {
    let mut f = Fixture::new()?;
    f.check()["max_bytes"] = json!(1);
    f.policy["gates"]["QG-01"] = json!({"checks":[{
        "id":"func","type":"command","target":"suite","argv":["missing"]
    }]});
    let (result, _) = f.run("mixed", None, false)?;
    assert_eq!(result["decision"], "blocked");
    assert_eq!(result["incomplete"][0]["id"], "func");
    let report = sarif(&result);
    let run = &report["runs"][0];
    assert_eq!(run["invocations"][0]["executionSuccessful"], false);
    assert_eq!(run["results"][0]["ruleId"], "PERF-002");
    assert_eq!(
        run["results"][0]["partialFingerprints"]["wdes/v2"],
        result["findings"][0]["fingerprint"]
    );
    Ok(())
}

#[test]
fn only_current_waivers_for_an_exact_fingerprint_apply() -> Result<()> {
    let mut f = Fixture::new()?;
    f.check()["max_bytes"] = json!(1);
    let fingerprint = canonical(&json!(["PERF-002", "app stylesheet", ""]));
    f.policy["exceptions"] = json!([{
        "fingerprint":fingerprint,"reason":"brand asset","owner":"Design","reference":"ADR-1","expires":"2099-01-01"
    }]);
    let (allowed, _) = f.run("allowed", None, false)?;
    assert_eq!(allowed["decision"], "eligible_for_scoped_review");
    assert_eq!(allowed["findings"][0]["fingerprint"], fingerprint);
    f.policy["exceptions"][0]["expires"] = json!("2000-01-01");
    assert_eq!(f.run("expired", None, false)?.0["decision"], "blocked");
    f.policy["exceptions"][0]["expires"] = json!("2099-01-01");
    f.check()["target"] = json!("different");
    assert_eq!(f.run("other", None, false)?.0["decision"], "blocked");
    Ok(())
}

#[test]
fn critical_issues_are_never_waived_or_grandfathered() -> Result<()> {
    let mut f = Fixture::new()?;
    f.check()["max_bytes"] = json!(1);
    f.policy["allow_existing_noncritical"] = json!(true);
    f.policy["exceptions"] = json!([{
        "fingerprint":canonical(&json!(["PERF-002","app stylesheet",""])),
        "reason":"approved","owner":"team","reference":"ADR-2","expires":"2099-01-01"
    }]);
    // Simulate a critical project finding, retaining a consistent manifest and real measurements.
    let (_, bundle) = f.run("critical", None, false)?;
    let mut record = read_json(&bundle.join("size.json"))?;
    record["findings"][0]["severity"] = json!("critical");
    let bytes = serde_json::to_vec(&record)?;
    fs::write(bundle.join("size.json"), &bytes)?;
    let mut manifest = read_json(&bundle.join("run.json"))?;
    manifest["records"][0]["sha256"] = json!(digest(&bytes));
    fs::write(bundle.join("run.json"), serde_json::to_vec(&manifest)?)?;
    let result = assess(&bundle, &f.policy, Some(&bundle))?;
    assert_eq!(result["findings"][0]["origin"], "existing");
    assert_eq!(result["decision"], "blocked");
    Ok(())
}

#[test]
fn reviewed_files_and_their_attribution_are_checked() -> Result<()> {
    let mut f = Fixture::for_gate("QG-07")?;
    f.check()["type"] = json!("review");
    f.check()["reviewer"] = json!("Team");
    f.check()["file"] = json!("review.json");
    let review = json!({
        "target":"app stylesheet","reviewer":"Team","revision":"abc","decision":"accept",
        "observation":"Checked the three named states on narrow layout.",
        "files":{"app.css":digest(&fs::read(f.project.join("app.css"))?)}
    });
    write_json(&f.project.join("review.json"), &review)?;
    let (accepted, bundle) = f.run("accepted", None, false)?;
    assert_eq!(accepted["decision"], "eligible_for_scoped_review");
    assert_eq!(
        read_json(&bundle.join("size.json"))?["tool"],
        "human review / Team"
    );
    assert_eq!(read_json(&bundle.join("size-review.json"))?, review);
    fs::write(f.project.join("app.css"), "changed")?;
    assert_eq!(
        f.run("stale", None, false)?.0["decision"],
        "insufficient_evidence"
    );
    Ok(())
}

fn git_base(root: &Path) -> Result<()> {
    for args in [
        vec!["init", "-q"],
        vec!["add", "."],
        vec![
            "-c",
            "user.name=Fixture",
            "-c",
            "user.email=fixture@localhost",
            "commit",
            "-qm",
            "base",
        ],
    ] {
        assert!(Command::new("git")
            .args(args)
            .current_dir(root)
            .output()?
            .status
            .success());
    }
    Ok(())
}

#[test]
fn architecture_includes_staged_and_untracked_files() -> Result<()> {
    let mut f = Fixture::for_gate("QG-02")?;
    git_base(&f.project)?;
    f.check()["type"] = json!("architecture");
    f.check()["base"] = json!("HEAD");
    f.check()["protected"] = json!(["app.css", "routes/*"]);
    assert_eq!(
        f.run("initial", None, false)?.0["decision"],
        "eligible_for_scoped_review"
    );
    fs::write(f.project.join("app.css"), "edit")?;
    assert!(Command::new("git")
        .args(["add", "app.css"])
        .current_dir(&f.project)
        .output()?
        .status
        .success());
    fs::create_dir_all(f.project.join("routes/nested"))?;
    fs::write(f.project.join("routes/nested/new page.js"), "")?;
    fs::write(f.project.join("unrelated.js"), "")?;
    let (result, bundle) = f.run("diff", None, false)?;
    assert_eq!(result["decision"], "blocked");
    let changed: Vec<_> = result["findings"]
        .as_array()
        .unwrap()
        .iter()
        .map(|v| &v["location"])
        .collect();
    assert_eq!(changed, ["app.css", "routes/nested/new page.js"]);
    assert_eq!(assess(&bundle, &f.policy, None)?, result);
    let mut record = read_json(&bundle.join("size.json"))?;
    record["findings"] = json!([]);
    let bytes = serde_json::to_vec(&record)?;
    fs::write(bundle.join("size.json"), &bytes)?;
    let mut manifest = read_json(&bundle.join("run.json"))?;
    manifest["records"][0]["sha256"] = json!(digest(&bytes));
    fs::write(bundle.join("run.json"), serde_json::to_vec(&manifest)?)?;
    assert!(assess(&bundle, &f.policy, None).is_err());
    // The staged edit will still ship even when the worktree matches HEAD again.
    fs::write(f.project.join("app.css"), ".ok {}\n")?;
    f.check()["protected"] = json!(["app.css", "*.out"]);
    let (staged, bundle) = f.run("project/test output/staged", None, false)?;
    assert_eq!(staged["decision"], "blocked");
    assert_eq!(staged["findings"][0]["location"], "app.css");
    assert_eq!(staged["findings"].as_array().unwrap().len(), 1);
    assert!(
        read_json(&bundle.join("size.json"))?["measurements"]["staging"]
            .as_str()
            .is_some_and(
                |dir| Path::new(dir).is_relative() && Path::new(dir).starts_with("test output")
            )
    );
    assert_eq!(assess(&bundle, &f.policy, None)?, staged);
    Ok(())
}

#[test]
fn scope_escape_and_unverified_scanners_cannot_pass() -> Result<()> {
    let mut f = Fixture::new()?;
    let outside = f.dir.path().join("outside");
    fs::write(&outside, "x")?;
    for (name, files) in [
        ("escape", json!(["../outside"])),
        ("absolute", json!([outside])),
        ("absent", json!(["absent.js"])),
        ("repeat", json!(["app.css", "app.css"])),
        ("alias", json!(["app.css", "./app.css"])),
    ] {
        f.check()["files"] = files;
        assert_eq!(
            f.run(name, None, false)?.0["decision"],
            "insufficient_evidence"
        );
    }
    let mut f = Fixture::for_gate("QG-02")?;
    f.check()["type"] = json!("impeccable");
    f.check()["files"] = json!(["app.css", "styles.bin"]);
    fs::write(f.project.join("styles.bin"), "")?;
    assert_eq!(
        f.run("unsupported", None, false)?.0["decision"],
        "insufficient_evidence"
    );
    f.check()["files"] = json!(["app.css"]);
    let policy = f.dir.path().join("policy.json");
    write_json(&policy, &f.policy)?;
    let result = Command::new(CLI)
        .env("WDES_IMPECCABLE_BIN", &outside)
        .args(["audit", "--project"])
        .arg(&f.project)
        .arg("--policy")
        .arg(&policy)
        .arg("--out")
        .arg(f.dir.path().join("unverified"))
        .output()?;
    assert_eq!(result.status.code(), Some(2));
    let report: Value = serde_json::from_slice(&result.stdout)?;
    assert_eq!(report["decision"], "insufficient_evidence");
    assert!(report["incomplete"][0]["reason"]
        .as_str()
        .unwrap()
        .contains("checksum mismatch"));
    Ok(())
}

#[test]
fn architecture_scopes_tracked_and_untracked_paths_to_the_project() -> Result<()> {
    let mut f = Fixture::for_gate("QG-02")?;
    let sibling = f.dir.path().join("sibling.css");
    fs::write(&sibling, "old")?;
    git_base(f.dir.path())?;
    fs::write(&sibling, "new")?;
    fs::write(f.project.join("app.css"), "changed")?;
    fs::write(f.project.join("new.css"), "")?;
    *f.check() = json!({"id":"scope","type":"architecture","target":"assets",
        "base":"HEAD","protected":["app.css","sibling.css","new.css"]});
    let (result, _) = f.run("nested", None, false)?;
    let paths: Vec<_> = result["findings"]
        .as_array()
        .unwrap()
        .iter()
        .map(|row| &row["location"])
        .collect();
    assert_eq!(paths, ["app.css", "new.css"]);
    Ok(())
}

#[test]
fn architecture_excludes_only_its_own_staging_directory() -> Result<()> {
    let mut f = Fixture::new()?;
    git_base(&f.project)?;
    let existing = "evidence/.wdes-existing/bundle";
    fs::create_dir_all(f.project.join(existing))?;
    fs::write(f.project.join(existing).join("keep.json"), "{}")?;
    f.policy["gates"]["QG-02"] = json!({"checks":[{
        "id":"scope","type":"architecture","target":"assets",
        "base":"HEAD","protected":["*.json"]
    }]});
    let (result, _) = f.run("project/evidence/run", None, false)?;
    assert_eq!(result["findings"].as_array().unwrap().len(), 1, "{result}");
    assert_eq!(
        result["findings"][0]["location"],
        "evidence/.wdes-existing/bundle/keep.json"
    );
    Ok(())
}

#[test]
fn policy_checks_derived_artifact_names_in_both_orders() -> Result<()> {
    for (gate, suffix, mut producer) in [
        ("QG-07", "review", json!({"type":"review"})),
        (
            "QG-04",
            "axe",
            json!({"type":"browser","axe_rules":["label"]}),
        ),
        (
            "QG-06",
            "timing",
            json!({"type":"browser","dom_ready_budget_ms":500}),
        ),
        (
            "QG-05",
            "screen",
            json!({"type":"browser","snapshot":{"capture":true}}),
        ),
    ] {
        let mut f = Fixture::for_gate(gate)?;
        producer["id"] = json!("Home");
        producer["target"] = json!("page");
        if producer["type"] == "browser" {
            producer["viewport"] = json!([320, 600]);
            producer["url"] = json!("index.html");
        }
        let mut record = producer.clone();
        record["id"] = json!(format!("home-{suffix}"));
        for pair in [json!([producer, record]), json!([record, producer])] {
            f.policy["gates"][gate]["checks"] = pair;
            assert!(policy_checks(&f.policy).is_err(), "{suffix}");
        }
        f.policy["gates"][gate]["checks"] = json!([record]);
        f.policy["gates"]["QG-01"] = json!({"checks":[{"id":"Home","type":"command","target":"page","argv":["git","--version"]}]});
        policy_checks(&f.policy)?;
    }
    Ok(())
}

#[test]
fn policy_requires_timeout_in_integer_seconds_before_audit() -> Result<()> {
    let mut f = Fixture::new()?;
    for seconds in [1, 600] {
        f.check()["timeout"] = json!(seconds);
        policy_checks(&f.policy)?;
    }
    for invalid in [
        json!(900),
        json!(601),
        json!(0),
        json!(-1),
        json!(1.5),
        json!("1"),
        Value::Null,
    ] {
        f.check()["timeout"] = invalid;
        assert!(policy_checks(&f.policy).is_err());
    }
    assert!(f.run("missing/run", None, false).is_err());
    assert!(!f.dir.path().join("missing").exists());
    Ok(())
}

#[test]
#[ignore = "requires pinned Impeccable engine and PostCSS"]
fn advisory_scan_alone_cannot_pass_design_system_review() -> Result<()> {
    let mut f = Fixture::for_gate("QG-02")?;
    fs::write(
        f.project.join("app.css"),
        ".summary-card { border-left: 4px solid #ff0000; border-radius: 12px; }",
    )?;
    *f.check() = json!({"id":"scan","type":"impeccable","target":"styles","files":["app.css"]});
    let (solo, bundle) = f.run("solo", None, false)?;
    assert_eq!(solo["decision"], "insufficient_evidence");
    assert_eq!(solo["gates"]["QG-02"], "NOT RUN");
    assert!(!solo["findings"].as_array().unwrap().is_empty());
    assert!(solo["incomplete"][0]["reason"]
        .as_str()
        .unwrap()
        .contains("advisory"));
    assert_eq!(solo, assess(&bundle, &f.policy, None)?);
    f.policy["gates"]["QG-02"]["checks"]
        .as_array_mut()
        .unwrap()
        .push(
            json!({"id":"tokens","type":"tokens","target":"styles","files":["app.css"],
            "properties":{"border-radius":["12px"]}}),
        );
    let (paired, _) = f.run("paired", None, false)?;
    assert_eq!(paired["gates"]["QG-02"], "PASS", "{paired}");
    assert_eq!(
        paired["findings"][0]["sources"],
        solo["findings"][0]["sources"]
    );
    Ok(())
}

#[test]
#[ignore = "requires Node.js and PostCSS"]
fn tokens_fold_standard_property_names_but_preserve_custom_case() -> Result<()> {
    fn rewrite_record(bundle: &Path, change: impl FnOnce(&mut Value)) -> Result<()> {
        let mut record = read_json(&bundle.join("tokens.json"))?;
        change(&mut record);
        let bytes = serde_json::to_vec(&record)?;
        fs::write(bundle.join("tokens.json"), &bytes)?;
        let mut manifest = read_json(&bundle.join("run.json"))?;
        manifest["records"][0]["sha256"] = json!(digest(&bytes));
        fs::write(bundle.join("run.json"), serde_json::to_vec(&manifest)?)?;
        Ok(())
    }

    let mut f = Fixture::for_gate("QG-02")?;
    fs::write(
        f.project.join("app.css"),
        ".a { COLOR:red; padding:2px; --Brand:red; --brand:blue; }",
    )?;
    *f.check() = json!({"id":"tokens","type":"tokens","target":"styles","files":["app.css"],
        "properties":{"color":["blue"],"PaDDing":["0"],"--Brand":["red"],"--brand":["green"]}});
    let (result, bundle) = f.run("tokens", None, false)?;
    assert_eq!(result["decision"], "blocked", "{result}");
    let mut anchors: Vec<_> = result["findings"]
        .as_array()
        .unwrap()
        .iter()
        .map(|row| row["anchor"].as_str().unwrap())
        .collect();
    anchors.sort_unstable();
    assert_eq!(
        anchors,
        [
            ".a / --brand = blue",
            ".a / color = red",
            ".a / padding = 2px"
        ]
    );
    rewrite_record(&bundle, |record| {
        record["findings"][0]["confidence"] = json!("suspected")
    })?;
    assert!(assess(&bundle, &f.policy, None).is_err());
    rewrite_record(&bundle, |record| record["findings"] = json!([]))?;
    assert!(assess(&bundle, &f.policy, None).is_err());
    f.check()["properties"]["COLOR"] = json!(["red"]);
    assert_eq!(
        f.run("ambiguous", None, false)?.0["decision"],
        "insufficient_evidence"
    );
    f.check()["properties"] = json!({"--BRAND":["red"]});
    let (empty, bundle) = f.run("no-match", None, false)?;
    assert_eq!(empty["decision"], "insufficient_evidence");
    assert_eq!(empty["gates"]["QG-02"], "NOT RUN");
    assert_eq!(read_json(&bundle.join("tokens-tokens.out"))?["checked"], 0);
    f.check()["properties"] = json!({"--Brand":["red"]});
    let (matched, bundle) = f.run("approved", None, false)?;
    assert_eq!(matched["gates"]["QG-02"], "PASS");
    assert_eq!(read_json(&bundle.join("tokens-tokens.out"))?["checked"], 1);
    rewrite_record(&bundle, |record| {
        record["measurements"]["checked"] = json!(2)
    })?;
    assert!(assess(&bundle, &f.policy, None).is_err());
    Ok(())
}

fn fixture_coverage(f: &mut Fixture) {
    f.policy["coverage"] = json!({"routes":["/pages/a.html"], "viewports":[[320,600]]});
    *f.check() = json!({"id":"page","type":"browser","target":"page","url":"pages/a.html",
        "route":"/pages/a.html","viewport":[320,600],"ready":"main","reflow":true});
}

#[test]
fn coverage_requires_a_relative_fixture_or_matching_loopback_url() -> Result<()> {
    let mut f = Fixture::for_gate("QG-05")?;
    fixture_coverage(&mut f);
    for bad in [
        "/pages/a.html",
        "../pages/a.html",
        "pages/../pages/a.html",
        "pages/a.html?query",
        "file:///pages/a.html",
        "https://example.org/pages/a.html",
        "other.html",
    ] {
        f.check()["url"] = json!(bad);
        assert!(policy_checks(&f.policy).is_err(), "{bad}");
    }
    for good in [
        "pages/a.html",
        "./pages/a.html",
        "http://localhost/pages/a.html?q",
    ] {
        f.check()["url"] = json!(good);
        policy_checks(&f.policy)?;
    }
    Ok(())
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn coverage_records_the_opened_fixture_for_reassessment() -> Result<()> {
    let mut f = Fixture::for_gate("QG-05")?;
    fixture_coverage(&mut f);
    fs::create_dir(f.project.join("pages"))?;
    fs::write(f.project.join("pages/a.html"), "<main>Ready</main>")?;
    let (result, out) = f.run("coverage", None, false)?;
    assert_eq!(result["decision"], "eligible_for_scoped_review", "{result}");
    assert_eq!(result["coverage"]["opened"], 1);
    assert_eq!(
        read_json(&out.join("page.json"))?["measurements"]["opened_path"],
        "/pages/a.html"
    );
    assert_eq!(result, assess(&out, &f.policy, None)?);

    fs::write(
        f.project.join("pages/a.html"),
        "<script>location.replace('other.html')</script>",
    )?;
    fs::write(f.project.join("pages/other.html"), "<main>Ready</main>")?;
    let (redirected, out) = f.run("redirected", None, false)?;
    assert_eq!(redirected["coverage"]["opened"], 0);
    assert_eq!(
        redirected["incomplete"][0]["reason"],
        "Expected route did not open"
    );
    assert_eq!(redirected, assess(&out, &f.policy, None)?);
    Ok(())
}
