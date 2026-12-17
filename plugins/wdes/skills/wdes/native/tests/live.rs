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
        return serde_json::from_slice(&output.stderr).unwrap_or(Value::Null);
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
        &["live", "--demo", "--lang", "unknown"],
        &["live", "--url", "index.html", "--lang", "tr"],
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
fn design_uses_the_selected_list_without_exposing_its_copy() {
    let dir = tempfile::tempdir().unwrap();
    fs::write(
        dir.path().join("index.html"),
        "<main><ul style='display:grid;gap:20px'><li><time>Private copy</time></li><li><time>Later</time></li></ul></main>",
    )
    .unwrap();
    let output = Command::new(env!("CARGO_BIN_EXE_wdes-native"))
        .args(["live", "--project"])
        .arg(dir.path())
        .args([
            "--url",
            "index.html",
            "--once",
            "--focus",
            "design",
            "--selector",
            "ul",
        ])
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
    assert!(!String::from_utf8_lossy(&output.stdout).contains("Private copy"));
    let sample: Value = serde_json::from_slice(&output.stdout).unwrap();
    assert_eq!(sample["context"]["parent"]["tag"], "main");
    let choices = sample["variants"].as_array().unwrap();
    assert_eq!(choices.len(), 3);
    assert_eq!(choices[0]["parts"][1]["path"], "li:nth-child(2)");
    assert_eq!(choices[0]["parts"][1]["styles"]["padding-block"], "10px");
    assert!(choices
        .iter()
        .all(|v| v["styles"]["grid-template-columns"].is_null()));
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn packaged_demo_starts_with_a_real_heading() {
    for (lang, selector) in [
        ("", "#headline"),
        ("en", "html[lang=en] #headline"),
        ("tr", "html[lang=tr] #headline"),
    ] {
        let mut cmd = Command::new(env!("CARGO_BIN_EXE_wdes-native"));
        cmd.args(["live", "--demo", "--once", "--focus", "layout"]);
        if !lang.is_empty() {
            cmd.args(["--lang", lang, "--selector", selector]);
        }
        let output = cmd.output().unwrap();
        assert!(output.status.success(), "{output:?}");
        let selected: Value = serde_json::from_slice(&output.stdout).unwrap();
        assert_eq!(selected["selector"], "#headline");
        assert!(selected["width"].as_u64().unwrap() > 0);
        assert!(selected["styles"]["font-size"].is_string());
    }
}

#[test]
fn reject_non_local_targets_before_browser_start() {
    let dir = tempfile::tempdir().unwrap();
    let project = dir.path().join("project");
    fs::create_dir(&project).unwrap();
    fs::write(dir.path().join("outside.html"), FIXTURE).unwrap();
    let local_only = "Use a project file or local development server";
    for (url, expected) in [
        ("../outside.html", "Path outside root"),
        ("file:///outside.html", local_only),
        ("https://example.org", local_only),
        (
            "http://user:password@localhost/",
            "Use a local URL without credentials",
        ),
        ("http://localhost.example.org/", local_only),
    ] {
        let error = live(&project, url, None, false);
        assert!(
            error["error"]
                .as_str()
                .is_some_and(|e| e.starts_with(expected)),
            "{url}: {error}"
        );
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
    assert!(page.get("lineProfile").is_none());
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
fn live_accounts_for_the_clickable_label_of_a_small_choice() {
    let dir = tempfile::tempdir().unwrap();
    let html = r#"<!doctype html><style>
      label, a { display:block; width:160px; height:48px }
      input { width:13px; height:13px }
    </style>
    <label><input type="radio" id="pickup">Pickup</label>
    <input type="checkbox" id="gift"><label for="gift">Gift wrap</label>
    <label style="height:20px"><input type="radio" id="small">Other</label>
    <input type="checkbox" id="hidden"><label for="hidden" hidden>Insurance</label>
    <input type="radio" id="blocked"><label for="blocked" style="pointer-events:none">Courier</label>
    <input type="radio" id="link"><label for="link"><a href="/">Terms</a></label>"#;
    fs::write(dir.path().join("choices.html"), html).unwrap();
    let page = live(dir.path(), "choices.html", None, true);
    let targets: Vec<_> = page["findings"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|row| row["rule"] == "A11Y-007")
        .map(|row| row["selector"].as_str().unwrap())
        .collect();
    assert_eq!(targets, ["#small", "#hidden", "#blocked", "#link"]);
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn typography_prompts_are_separate_and_do_not_quote_the_page() {
    let dir = tempfile::tempdir().unwrap();
    let html = r#"<!doctype html><html lang="en"><title>Review</title>
      <style>p{font:18px/28px monospace;width:24ch;margin:0}#initial::first-letter{float:left;font-size:60px}</style>
      <p id="short">aaaaaaaaa bbbbbbbbb ccccccccc ddddddddd eeeeeeeee fffffffff ggggggggg hhhhhhhhh secretword</p>
      <span id="fine" style="font-size:11px">Private copy</span>
      <div hidden style="font-size:10px">Ignore this</div>
      <p id="manual">aaaaaaaaa bbbbbbbbb ccccccccc ddddddddd eeeeeeeee fffffffff ggggggggg hhhhhhhhh<br>secretword</p>
      <p id="initial">Drop cap<br>second row<br>third row</p></html>"#;
    fs::write(dir.path().join("type.html"), html).unwrap();
    let sample = live(dir.path(), "type.html", None, true);
    let notes = sample["advice"].as_array().unwrap();
    assert_eq!(notes.len(), 2, "{notes:?}");
    assert!(notes.iter().all(|note| note["rule"] == "UI-006"));
    assert_eq!(notes[0]["selector"], "#short");
    assert_eq!(notes[1]["selector"], "#fine");
    assert!(sample["findings"].as_array().unwrap().is_empty());
    assert!(!sample.to_string().contains("secretword"));
    let initial = live(dir.path(), "type.html", Some("#initial"), true);
    assert_eq!(initial["lines"], 3);
    assert_eq!(
        initial["lineProfile"]["characters"],
        serde_json::json!([7, 10, 9])
    );
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn short_paragraph_advice_requires_a_real_isolated_last_word() {
    let dir = tempfile::tempdir().unwrap();
    let html = r#"<!doctype html><html lang="en"><title>Wrap review</title>
      <style>
        p,h2{font:18px/28px monospace;width:25ch;margin:0}
        #initial::first-letter{float:left;font-size:36px}
      </style>
      <p id="lead">Keep your private plans safe.</p>
      <p id="split" style="padding:0 8ch">Keep your private plans sa<span>fe.</span></p>
      <p id="single" style="width:32ch">Keep your private plans safe.</p>
      <p id="pair" style="width:20ch">Keep your private plans safe.</p>
      <p id="wide-tail">Keep your private plans confidential.</p>
      <p id="unbroken" style="overflow-wrap:anywhere">Keep your private plans ABCDEFGHIJKLMNOPQRSTUVWXYZ</p>
      <p id="manual">Keep your private plans<br>safe.</p>
      <p id="initial">Keep your private plans safe.</p>
      <p id="hidden">Keep your private plans <span hidden>quite</span> safe.</p>
      <p id="vertical" style="writing-mode:vertical-rl;height:25ch">Keep your private plans safe.</p>
      <p id="offset">Keep your private plans <span style="position:relative;top:4px">safe.</span></p>
      <p id="clipped" style="height:28px;overflow:hidden">Keep your private plans safe.</p>
      <p id="label" role="button">Keep your private plans safe.</p>
      <p id="two" style="width:14ch">Confidential data</p>
      <h2>Keep your private plans safe.</h2></html>"#;
    fs::write(dir.path().join("wrap.html"), html).unwrap();
    let sample = live(dir.path(), "wrap.html", None, true);
    let notes = sample["advice"].as_array().unwrap();
    assert_eq!(notes.len(), 2, "{notes:?}");
    assert_eq!(notes[0]["selector"], "#lead");
    assert_eq!(notes[1]["selector"], "#split");
    assert!(notes.iter().all(|note| note["rule"] == "UI-006"));
    assert!(sample["findings"].as_array().unwrap().is_empty());
    assert!(!sample.to_string().contains("private plans"));
    assert!(!sample.to_string().contains("safe."));
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn selected_line_profile_counts_visible_graphemes_and_uses_content_width() {
    let dir = tempfile::tempdir().unwrap();
    let html = r#"<!doctype html><html lang="tr"><meta charset="utf-8">
      <style>h1{font:20px/32px monospace;width:10ch;padding:0 30px;border:2px solid}</style>
      <h1 id="heading">ab    <em>cd</em>      xy<br>İ<em>ğ</em> e&#x301;  👩🏽‍💻</h1>
      <div style="transform:rotate(2deg)"><h2 id="poster" style="font:60px/1 monospace;transform:rotate(-8deg) skewX(-5deg)">LOUD<span>!</span><br>LIVE</h2></div>
      <h2 id="mixed" style="font:24px/1.2 Arial"><span style="display:block;font:48px/1.1 Arial">Name<i style="font:20px/1 Arial;vertical-align:top">01</i></span>Next</h2>
      <p id="columns" style="columns:2">Private copy</p>
      <p id="long"></p><script>document.querySelector('#long').textContent='x'.repeat(2401)</script>
      </html>"#;
    fs::write(dir.path().join("lines.html"), html).unwrap();
    let sample = live(dir.path(), "lines.html", Some("#heading"), true);
    assert_eq!(sample["lines"], 2);
    let profile = &sample["lineProfile"];
    assert_eq!(profile["characters"], serde_json::json!([8, 6]));
    assert_eq!(profile["fill"][0], 80);
    assert_eq!(profile["widths"].as_array().unwrap().len(), 2);
    let content = sample["width"].as_f64().unwrap() - 64.0;
    let first = profile["widths"][0].as_f64().unwrap();
    assert!((first - content * 0.8).abs() <= 1.0);
    assert!(!sample.to_string().contains("👩🏽‍💻"));
    let poster = live(dir.path(), "lines.html", Some("#poster"), true);
    assert_eq!(poster["lines"], 2);
    assert!(poster.get("lineProfile").is_none());
    let mixed = live(dir.path(), "lines.html", Some("#mixed"), true);
    assert_eq!(mixed["lines"], 2);
    assert_eq!(
        mixed["lineProfile"]["characters"],
        serde_json::json!([6, 4])
    );
    for selector in ["#columns", "#long"] {
        let sample = live(dir.path(), "lines.html", Some(selector), true);
        assert!(sample["lines"].is_number());
        assert!(sample.get("lineProfile").is_none());
    }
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
        .arg(env!("CARGO_BIN_EXE_wdes-native"))
        .current_dir(env!("CARGO_MANIFEST_DIR"))
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
    assert_eq!(fs::read_to_string(file).unwrap(), FIXTURE);
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn review_and_undo_live_source_edit() {
    let dir = tempfile::tempdir().unwrap();
    let output = Command::new("node")
        .arg("tests/live-write.cjs")
        .arg(dir.path())
        .arg(env!("CARGO_BIN_EXE_wdes-native"))
        .current_dir(env!("CARGO_MANIFEST_DIR"))
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
}

#[test]
fn restrict_source_edits_to_project_html() {
    let dir = tempfile::tempdir().unwrap();
    fs::write(dir.path().join("style.css"), "h1{}").unwrap();
    for (args, expected) in [
        (
            &["--demo", "--edit"][..],
            "Editing requires a local HTML file",
        ),
        (
            &["--url", "http://localhost:3000", "--edit"],
            "Use a project-relative HTML file",
        ),
        (
            &["--url", "style.css", "--edit"],
            "Use a project-relative HTML file",
        ),
        (
            &["--url", "../index.html", "--undo"],
            "Use a project-relative HTML file",
        ),
        (
            &["--url", "index.html", "--edit", "--undo"],
            "cannot be used with",
        ),
        (
            &["--url", "index.html", "--edit", "--once"],
            "cannot be used with",
        ),
    ] {
        let output = Command::new(env!("CARGO_BIN_EXE_wdes-native"))
            .args(["live", "--project"])
            .arg(dir.path())
            .args(args)
            .output()
            .unwrap();
        assert!(
            String::from_utf8_lossy(&output.stderr).contains(expected),
            "{output:?}"
        );
        assert_eq!(output.status.code(), Some(2), "{output:?}");
    }
}

#[test]
fn explicit_votes_are_local_validated_and_resettable() {
    let root = tempfile::tempdir().unwrap();
    let prefs = |args: &[&str], ok: bool| {
        let output = Command::new(env!("CARGO_BIN_EXE_wdes-native"))
            .args(["preferences", "--project"])
            .arg(root.path())
            .args(args)
            .output()
            .unwrap();
        assert_eq!(output.status.success(), ok, "{output:?}");
        if ok {
            serde_json::from_slice::<Value>(&output.stdout).unwrap()
        } else {
            Value::Null
        }
    };
    let file = root.path().join(".wdes/preferences.json");
    let empty = prefs(&[], true);
    assert_eq!(empty, serde_json::json!({"version":1, "votes":{}}));
    prefs(
        &["--vote", "typeset:open", "--vote", "custom:secret"],
        false,
    );
    assert!(!root.path().join(".wdes").exists());
    prefs(
        &["--vote", "typeset:open", "--vote", "identity:utility"],
        true,
    );
    let saved = prefs(&["--vote", "identity:utility"], true);
    assert_eq!(
        saved["votes"],
        serde_json::json!({"typeset:open":1,"identity:utility":2})
    );
    let other = tempfile::tempdir().unwrap();
    assert!(wdes_native::live::preference_scores(other.path())
        .unwrap()
        .is_empty());
    prefs(&["--vote", "layout:airy", "--reset"], false);
    assert_eq!(prefs(&[], true), saved);
    assert_eq!(prefs(&["--reset"], true), empty);
    assert!(!file.exists());
    fs::write(&file, "unrelated data").unwrap();
    prefs(&["--reset"], false);
    prefs(&["--vote", "wrap:pretty"], false);
    assert_eq!(fs::read_to_string(file).unwrap(), "unrelated data");
}

#[test]
#[cfg(unix)]
fn reject_linked_project_state() {
    use std::os::unix::fs::symlink;
    let root = tempfile::tempdir().unwrap();
    let other = tempfile::tempdir().unwrap();
    symlink(other.path(), root.path().join(".wdes")).unwrap();
    assert!(wdes_native::live::preference_scores(root.path()).is_err());
    fs::write(other.path().join("file.html"), FIXTURE).unwrap();
    symlink(
        other.path().join("file.html"),
        root.path().join("file.html"),
    )
    .unwrap();
    let output = Command::new(env!("CARGO_BIN_EXE_wdes-native"))
        .args(["live", "--project"])
        .arg(root.path())
        .args(["--url", "file.html", "--edit"])
        .output()
        .unwrap();
    assert_eq!(output.status.code(), Some(2));
    assert!(String::from_utf8_lossy(&output.stderr).contains("symlinks"));
}

#[test]
#[cfg(unix)]
fn preference_lock_expires_with_the_writer() {
    let project = tempfile::tempdir().unwrap();
    let state = project.path().join(".wdes");
    fs::create_dir(&state).unwrap();
    fs::write(state.join(".preferences.lock"), "").unwrap();
    let vote = || {
        Command::new(env!("CARGO_BIN_EXE_wdes-native"))
            .current_dir(project.path())
            .args(["preferences", "--vote", "wrap:pretty"])
            .output()
            .unwrap()
    };
    assert!(vote().status.success());
    let active = fs::File::open(&state).unwrap();
    active.try_lock().unwrap();
    let busy = vote();
    assert!(!busy.status.success());
    assert!(String::from_utf8_lossy(&busy.stderr).contains("Preferences are locked"));
    drop(active);
    assert!(vote().status.success());
    assert_eq!(
        wdes_native::live::preference_scores(project.path()).unwrap()["wrap:pretty"],
        2
    );
}

#[test]
#[ignore = "requires a local fixture server"]
fn fixture_server_recovers_after_missing_file() {
    use std::io::{Read, Write};
    let dir = tempfile::tempdir().unwrap();
    let file = dir.path().join("fixture.html");
    let url = support::serve(&file, 0);
    let request = || {
        let mut stream =
            std::net::TcpStream::connect(url.strip_prefix("http://").unwrap()).unwrap();
        stream
            .write_all(
                b"GET /fixture.html HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n",
            )
            .unwrap();
        let mut reply = String::new();
        stream.read_to_string(&mut reply).unwrap();
        reply
    };
    assert!(request().starts_with("HTTP/1.1 500"));
    fs::write(file, "recovered").unwrap();
    assert!(request().ends_with("recovered"));
}
