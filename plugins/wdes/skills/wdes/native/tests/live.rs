mod support;

use std::fs;
use std::path::Path;
use std::process::Command;

use serde_json::Value;

const FIXTURE: &str = r#"<!doctype html>
<html lang="en"><title>Review</title><body style="width:1800px">
<button id="small" style="width:14px;height:14px;padding:0" onclick="this.textContent='Clicked'"></button>
<img src="data:," width="50" height="40">
<button hidden></button>
<input aria-label="Search" value="private form input" style="height:32px">
<h1 id="title" style="font-size: 25px">Private copy</h1>
</body></html>"#;

fn live(root: &Path, url: &str, selector: Option<&str>, ok: bool) -> Value {
    let mut cmd = Command::new(env!("CARGO_BIN_EXE_wdes-native"));
    cmd.arg("live")
        .arg("--project")
        .arg(root)
        .args(["--url", url, "--once"]);
    if let Some(selector) = selector {
        cmd.args(["--selector", selector]);
    }
    let output = cmd.output().unwrap();
    assert_eq!(
        output.status.code(),
        Some(if ok { 0 } else { 2 }),
        "{output:?}"
    );
    if !ok {
        assert!(output.stdout.is_empty());
        return Value::Null;
    }
    let raw = String::from_utf8(output.stdout).unwrap();
    assert!(!raw.contains("private form input") && !raw.contains("Private copy"));
    serde_json::from_str(&raw).unwrap()
}

#[test]
fn live_requires_one_page_and_a_known_focus() {
    for args in [
        &["live"][..],
        &["live", "--demo", "--url", "index.html"],
        &["live", "--demo", "--focus", "unknown"],
    ] {
        let output = Command::new(env!("CARGO_BIN_EXE_wdes-native"))
            .args(args)
            .output()
            .unwrap();
        assert_eq!(output.status.code(), Some(2));
    }
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn packaged_demo_starts_with_a_real_heading() {
    let output = Command::new(env!("CARGO_BIN_EXE_wdes-native"))
        .args(["live", "--demo", "--once", "--focus", "layout"])
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
    let selected: Value = serde_json::from_slice(&output.stdout).unwrap();
    assert_eq!(selected["selector"], "#headline");
    assert!(selected["width"].as_u64().unwrap() > 0);
    assert!(selected["styles"]["font-size"].is_string());
}

#[test]
fn reject_non_local_targets_before_browser_start() {
    let dir = tempfile::tempdir().unwrap();
    let project = dir.path().join("project");
    fs::create_dir(&project).unwrap();
    fs::write(dir.path().join("outside.html"), FIXTURE).unwrap();
    for url in [
        "../outside.html",
        "file:///outside.html",
        "https://example.org",
        "http://user:password@localhost/",
        "http://localhost.example.org/",
    ] {
        live(&project, url, None, false);
    }
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn headless_page_and_component_checks() {
    let dir = tempfile::tempdir().unwrap();
    let file = dir.path().join("sample.html");
    fs::write(&file, FIXTURE).unwrap();
    let page = live(dir.path(), "sample.html", None, true);
    assert!(page["selector"].is_null());
    let issues = page["findings"].as_array().unwrap();
    assert_eq!(issues.len(), 4, "{issues:?}");
    for rule in ["RWD-003", "A11Y-002", "A11Y-007", "A11Y-011"] {
        assert!(issues.iter().any(|item| item["rule"] == rule));
    }
    let url = format!("{}/sample.html", support::serve(&file, 0));
    let title = live(dir.path(), &url, Some("#title"), true);
    assert_eq!(title["selector"], "#title");
    assert_eq!(title["styles"]["font-size"], "25px");
    assert_eq!(title["findings"], serde_json::json!([]));
    live(dir.path(), "sample.html", Some("button"), false);
    live(dir.path(), "sample.html", Some("#absent"), false);
    assert_eq!(fs::read_to_string(file).unwrap(), FIXTURE);
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn interactive_preview_session() {
    let dir = tempfile::tempdir().unwrap();
    let file = dir.path().join("sample.html");
    fs::write(&file, FIXTURE).unwrap();
    let output = Command::new("node")
        .arg("tests/live-session.cjs")
        .arg(&file)
        .current_dir(env!("CARGO_MANIFEST_DIR"))
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
    assert_eq!(fs::read_to_string(file).unwrap(), FIXTURE);
}
