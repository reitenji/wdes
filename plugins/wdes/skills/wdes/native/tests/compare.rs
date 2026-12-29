use std::fs;
use std::path::Path;
use std::process::Command;

use serde_json::{json, Value};

const LABEL: &str = "First </script><script>alert(7)</script>";

fn project() -> tempfile::TempDir {
    let dir = tempfile::tempdir().unwrap();
    let page = r#"<!doctype html><meta name="viewport" content="width=device-width">
<style>body,p{margin:0} p{width:320px;max-width:100%;font:16px/24px sans-serif}</style>
<p id="text">Sample text</p>"#;
    let change = r#"<style>p{width:400px}@media(min-width:941px){p{width:250px}}</style>
<p id="only-first">Extra</p>"#;
    fs::write(dir.path().join("a.html"), format!("{page}{change}")).unwrap();
    fs::write(dir.path().join("b.html"), page).unwrap();
    dir
}

fn compare(root: &Path) -> Command {
    let mut cmd = Command::new(env!("CARGO_BIN_EXE_wdes-native"));
    cmd.args(["compare", "--project"])
        .arg(root)
        .args(["--page", "a.html", "--out"])
        .arg(root.join("report.html"));
    cmd
}

fn reject(root: &Path, args: &[&str], message: &str) {
    let output = compare(root).args(args).env("PATH", "").output().unwrap();
    assert_eq!(output.status.code(), Some(2), "{args:?} {output:?}");
    assert!(output.stdout.is_empty());
    // The exit code alone cannot distinguish a usage error from missing browser tools.
    let error = String::from_utf8(output.stderr).unwrap();
    assert!(error.contains(message), "{args:?} {error}");
}

#[test]
fn blind_comparison_checks_all_labels_and_separates_diagnostics() {
    let dir = project();
    let root = dir.path();
    reject(root, &["--blind"], "two to four");
    reject(root, &["--first-screen", "--page", "b.html"], "--blind");
    reject(
        root,
        &[
            "--blind", "--page", "b.html", "--page", "a.html", "--page", "b.html", "--page",
            "a.html",
        ],
        "two to four",
    );
    reject(
        root,
        &[
            "--blind", "--page", "b.html", "--page", "a.html", "--label", "First", "--label",
            "Second", "--label", " Second ",
        ],
        "distinct",
    );
    reject(
        root,
        &[
            "--blind", "--page", "b.html", "--label", "A", "--label", " A ",
        ],
        "distinct",
    );
    for diagnostic in [
        vec!["--selector", "#text"],
        vec!["--selector", "#text", "--anchor", "button"],
        vec!["--selector", "#text", "--wraps"],
        vec!["--text-stress"],
    ] {
        let mut args = vec!["--blind", "--page", "b.html"];
        args.extend(diagnostic);
        reject(root, &args, "--blind");
    }
    assert!(!root.join("report.html").exists());
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn blind_first_screen_captures_the_viewport_instead_of_the_document() {
    let dir = project();
    let root = dir.path();
    fs::write(
        root.join("a.html"),
        "<!doctype html><main style='height:2200px'>Tall page</main>",
    )
    .unwrap();
    let capture = |first: bool| {
        let mut cmd = compare(root);
        cmd.args(["--blind", "--page", "b.html", "--viewports", "390x844"]);
        if first {
            cmd.arg("--first-screen");
        }
        let output = cmd.output().unwrap();
        assert!(output.status.success(), "{output:?}");
        let result: Value = serde_json::from_slice(&output.stdout).unwrap();
        let file = root.join("report.html");
        let html = fs::read_to_string(&file).unwrap();
        fs::remove_file(file).unwrap();
        // PNG signature and IHDR for 390 x 844.
        let header = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAYYAAANM";
        assert_eq!(html.matches(header).count(), if first { 2 } else { 1 });
        assert_eq!(result["firstScreen"], first);
        result["reportId"].clone()
    };
    assert_ne!(capture(true), capture(false));
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn blind_ballots_survive_reloading_and_keep_later_edits_separate() {
    let dir = project();
    let root = dir.path();
    let page = root.join("a.html");
    let source = fs::read_to_string(&page)
        .unwrap()
        .replace("<meta", "<html lang=tr><meta");
    fs::write(&page, &source).unwrap();
    let result = compare(root)
        .args([
            "--blind",
            "--page",
            "b.html",
            "--label",
            LABEL,
            "--label",
            "Second",
            "--viewports",
            "390x844,940x780",
        ])
        .output()
        .unwrap();
    assert!(result.status.success(), "{result:?}");
    let summary: Value = serde_json::from_slice(&result.stdout).unwrap();
    assert_eq!(summary["blind"], true);
    assert_eq!(summary["language"], "tr");
    assert!(summary.get("pages").is_none());
    assert!(!summary.to_string().contains("Second"));
    let report = root.join("report.html");
    let html = fs::read_to_string(&report).unwrap();
    assert!(!html.contains("</script><script>alert(7)"));
    assert!(!html.contains("findings"));
    assert_eq!(html.matches("data:image/png;base64,").count(), 4);
    let browser = Command::new("node")
        .arg("tests/compare-blind.cjs")
        .arg(&report)
        .arg(summary["reportId"].as_str().unwrap())
        .output()
        .unwrap();
    assert!(browser.status.success(), "{browser:?}");
    // Exercise the JS/Rust receipt contract with opposite presentation orders.
    let feedback = Command::new(env!("CARGO_BIN_EXE_wdes-native"))
        .arg("feedback")
        .arg(root.join("review-0.json"))
        .arg(root.join("review-1.json"))
        .output()
        .unwrap();
    assert!(feedback.status.success(), "{feedback:?}");
    let aggregate: Value = serde_json::from_slice(&feedback.stdout).unwrap();
    assert_eq!(aggregate["reportId"], summary["reportId"]);
    assert_eq!(aggregate["blind"]["overall"]["skipped"], 2);
    assert_eq!(aggregate["afterReveal"]["overall"]["source1"], 1);
    assert_eq!(aggregate["afterReveal"]["overall"]["source2"], 1);
    assert_eq!(fs::read_to_string(page).unwrap(), source);
    assert_eq!(fs::read_to_string(report).unwrap(), html);
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn blind_multi_design_ballots_round_trip_through_feedback() {
    let dir = tempfile::tempdir().unwrap();
    let result = Command::new("node")
        .arg("tests/compare-many.cjs")
        .arg(env!("CARGO_BIN_EXE_wdes-native"))
        .arg(dir.path())
        .current_dir(env!("CARGO_MANIFEST_DIR"))
        .output()
        .unwrap();
    assert!(result.status.success(), "{result:?}");
}

#[test]
fn validates_pages_and_labels_before_launch() {
    let dir = project();
    let root = dir.path();
    reject(root, &[], "--page");
    reject(root, &["--page", "https://example.org/"], "local");
    reject(root, &["--page", "b.html", "--label", "First"], "--label");
    reject(root, &["--page", "b.html", "--anchor", "p"], "--selector");
    reject(root, &["--page", "b.html", "--wraps"], "--selector");
    reject(
        root,
        &["--page", "b.html", "--selector", "h1", "--anchor", " "],
        "anchor selector",
    );
    reject(root, &["--page", "b.html"].repeat(4), "--page");
    assert!(!root.join("report.html").exists());
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn wrap_trials_preserve_the_baseline_and_skip_nowrap() {
    let dir = project();
    let text = "aaaaa bbbbb ccccc ddddd";
    let page = format!(
        r#"<p style="font:20px/30px monospace;width:17ch;text-wrap-style:balance">{text}</p><button>Go</button>"#
    );
    let path = dir.path().join("a.html");
    fs::write(&path, &page).unwrap();
    fs::write(
        dir.path().join("b.html"),
        format!("<style>p{{white-space:nowrap}}</style>{page}"),
    )
    .unwrap();
    let output = compare(dir.path())
        .args([
            "--page",
            "b.html",
            "--selector",
            "p",
            "--anchor",
            "button",
            "--wraps",
            "--viewports",
            "390x844",
        ])
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
    assert!(!String::from_utf8_lossy(&output.stdout).contains("aaaaa"));
    let result: Value = serde_json::from_slice(&output.stdout).unwrap();
    let sample = &result["pages"][0]["samples"][0];
    let choices = &sample["wraps"];
    assert_eq!(choices[0]["style"], "auto");
    assert_eq!(choices[0]["lineProfile"]["characters"], json!([17, 5]));
    assert_eq!(choices[1]["style"], "pretty");
    assert_eq!(choices[2]["style"], "balance");
    assert_eq!(choices[2]["lineProfile"]["characters"], json!([11, 11]));
    assert_eq!(choices[2]["lineProfile"], sample["lineProfile"]);
    assert_eq!(choices[2]["anchorTop"], sample["anchor"]["top"]);
    assert_eq!(
        result["pages"][1]["samples"][0]["wraps"][0]["skipped"],
        "nowrap"
    );
    assert_eq!(fs::read_to_string(path).unwrap(), page);
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn text_stress_keeps_trials_separate_from_originals_and_wraps() {
    let dir = project();
    let source = r#"<!doctype html><meta charset=utf-8>
<style>
  body, p { margin:0 }
  p { font:16px/20px monospace; white-space:nowrap; padding-top:1rem }
  button { display:block; width:18rem; height:48px }
</style>
<p>abcdefghijklmnopqrstuvwxyz1234</p><button>Act</button>"#;
    fs::write(dir.path().join("a.html"), source).unwrap();
    fs::write(
        dir.path().join("b.html"),
        source
            .replace("18rem", "8rem")
            .replace("</style>", "p { overflow:hidden }</style>"),
    )
    .unwrap();
    let output = compare(dir.path())
        .args([
            "--page",
            "b.html",
            "--selector",
            "p",
            "--anchor",
            "button",
            "--wraps",
            "--text-stress",
            "--viewports",
            "320x700",
        ])
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
    let result: Value = serde_json::from_slice(&output.stdout).unwrap();
    for i in 0..2 {
        let original = &result["pages"][i]["samples"][0];
        assert_eq!(original["overflow"], 0);
        assert_eq!(original["anchor"]["top"], 36);
        assert_eq!(original["wraps"][0]["skipped"], "nowrap");
        let trials = &original["textStress"];
        assert_eq!(trials["root200"]["rootFontSize"], "32px");
        assert_eq!(trials["root200"]["selection"]["fontSize"], "16px");
        assert_eq!(trials["root200"]["overflow"], if i == 0 { 256 } else { 0 });
        assert_eq!(trials["root200"]["anchor"]["top"], 52);
        assert_eq!(trials["spacing"]["rootFontSize"], "16px");
        assert_eq!(trials["spacing"]["overflow"].as_u64().unwrap() > 0, i == 0);
        assert_eq!(trials["spacing"]["selection"]["clipped"], i == 1);
        assert_eq!(trials["spacing"]["anchor"]["top"], 72);
        assert_eq!(trials["spacing"]["anchor"]["inViewport"], 100);
    }
    assert_eq!(
        fs::read_to_string(dir.path().join("a.html")).unwrap(),
        source
    );
    assert!(!String::from_utf8_lossy(&output.stdout).contains("abcdefghijklmnopqrstuvwxyz"));
    let report = fs::read_to_string(dir.path().join("report.html")).unwrap();
    assert_eq!(report.matches("data:image/png;base64,").count(), 2);
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn text_stress_can_measure_pages_without_a_selector() {
    let dir = project();
    let output = compare(dir.path())
        .args([
            "--page",
            "b.html",
            "--text-stress",
            "--viewports",
            "320x700",
        ])
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
    let result: Value = serde_json::from_slice(&output.stdout).unwrap();
    for page in result["pages"].as_array().unwrap() {
        let trials = &page["samples"][0]["textStress"];
        assert_eq!(trials["root200"]["rootFontSize"], "32px");
        assert_eq!(trials["spacing"]["overflow"], 0);
        assert!(trials["root200"].get("selection").is_none());
        assert!(trials["spacing"].get("anchor").is_none());
    }
}

#[test]
fn rejects_duplicate_malformed_and_out_of_range_viewports() {
    let dir = project();
    for (sizes, message) in [
        ("940x780,940x780", "Duplicate"),
        ("940", "WIDTHxHEIGHT"),
        ("940xabc", "height"),
        ("239x844", "240"),
        ("390x239", "240"),
        ("2561x780", "2560"),
        ("940x2561", "2560"),
        (
            "300x400,301x400,302x400,303x400,304x400,305x400,306x400,307x400,308x400",
            "eight",
        ),
    ] {
        reject(
            dir.path(),
            &["--page", "b.html", "--viewports", sizes],
            message,
        );
    }
    assert!(!dir.path().join("report.html").exists());
}

#[test]
fn preserves_an_existing_report() {
    let dir = project();
    let report = dir.path().join("report.html");
    fs::write(&report, "original").unwrap();
    reject(dir.path(), &["--page", "b.html"], "new report");
    assert_eq!(fs::read_to_string(report).unwrap(), "original");
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn measures_each_page_and_reports_only_the_abrupt_change() {
    let dir = project();
    let output = compare(dir.path())
        .args(["--page", "b.html", "--label", LABEL, "--label", "Second"])
        .args(["--selector", "#text"])
        .args(["--viewports", "390x844,940x780,941x780"])
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
    let result: Value = serde_json::from_slice(&output.stdout).unwrap();
    let pages = result["pages"].as_array().unwrap();
    assert_eq!(pages.len(), 2);
    let viewports = [(390, 844), (940, 780), (941, 780)];
    for (page, label, widths) in [
        (&pages[0], LABEL, [390, 400, 250]),
        (&pages[1], "Second", [320, 320, 320]),
    ] {
        assert_eq!(page["label"], label);
        let samples = page["samples"].as_array().unwrap();
        assert_eq!(samples.len(), viewports.len());
        for (i, (width, height)) in viewports.iter().enumerate() {
            let sample = &samples[i];
            assert_eq!(sample["viewport"], json!({"width":width,"height":height}));
            assert_eq!(sample["width"], widths[i]);
            assert_eq!(sample["height"], 24);
            assert_eq!(sample["lines"], 1);
            assert!(sample["findings"].is_array());
            assert!(sample["advice"].is_array());
            assert_eq!(sample["overflow"], 0);
            assert!(sample.get("textStress").is_none());
        }
    }
    let changes = pages[0]["transitions"].as_array().unwrap();
    assert_eq!(changes.len(), 1);
    assert_eq!(changes[0]["rule"], "RWD-002");
    assert_eq!(changes[0]["from"]["width"], 940);
    assert_eq!(changes[0]["to"]["width"], 941);
    assert_eq!(pages[1]["transitions"], json!([]));
    let html = fs::read_to_string(dir.path().join("report.html")).unwrap();
    assert_eq!(html.matches("data:image/png;base64,").count(), 6);
    assert!(!html.contains("</script><script>alert(7)"));
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn measures_finished_animation_and_keeps_overflowing_pages_at_the_same_scale() {
    let dir = project();
    let animated = r#"<!doctype html><style>
        body { margin:0; width:780px }
        p { margin:0; font:16px/24px sans-serif; animation:widen 60s linear both }
        @keyframes widen { from { width:40px } to { width:280px } }
        </style><p id="text">Sample text</p>"#;
    fs::write(dir.path().join("a.html"), animated).unwrap();
    let output = compare(dir.path())
        .args(["--page", "b.html", "--selector", "#text"])
        .args(["--viewports", "390x844"])
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
    let result: Value = serde_json::from_slice(&output.stdout).unwrap();
    let sample = &result["pages"][0]["samples"][0];
    assert_eq!(sample["width"], 280);
    assert_eq!(sample["lines"], 1);
    assert_eq!(sample["overflow"], 390);
    assert_eq!(result["pages"][1]["samples"][0]["overflow"], 0);

    // The first 24 PNG bytes include the IHDR width and height, here 390 x 844.
    let header = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAYYAAANM";
    let html = fs::read_to_string(dir.path().join("report.html")).unwrap();
    assert_eq!(html.matches(header).count(), 2);
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn missing_selector_on_second_page_leaves_no_partial_report() {
    let dir = project();
    let output = compare(dir.path())
        .args(["--page", "b.html", "--selector", "#only-first"])
        .output()
        .unwrap();
    assert_eq!(output.status.code(), Some(2), "{output:?}");
    assert!(output.stdout.is_empty());
    assert!(!dir.path().join("report.html").exists());
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn composition_keeps_heading_and_next_action_in_the_same_capture() {
    let dir = project();
    for (name, heading, extra) in [
        ("a.html", "First<br>word", ""),
        ("b.html", "First word", ""),
        ("c.html", "First word", "hidden"),
    ] {
        let fixture = format!(
            r#"<!doctype html><style>body,h1{{margin:0}}h1{{font:20px/32px monospace}}</style>
            <h1>{heading}</h1><button {extra}>Private action</button>"#
        );
        fs::write(dir.path().join(name), fixture).unwrap();
    }
    let report = dir.path().join("report.html");
    for bad in ["h1", ".absent", "body, button"] {
        let output = compare(dir.path())
            .args([
                "--page",
                "b.html",
                "--selector",
                "h1",
                "--anchor",
                bad,
                "--viewports",
                "390x844",
            ])
            .output()
            .unwrap();
        assert!(!output.status.success());
        assert!(!report.exists());
    }
    let output = compare(dir.path())
        .args([
            "--page",
            "b.html",
            "--page",
            "c.html",
            "--selector",
            "h1",
            "--anchor",
            "button",
            "--viewports",
            "390x844",
        ])
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
    let result: Value = serde_json::from_slice(&output.stdout).unwrap();
    let pages = &result["pages"];
    assert_eq!(result["anchor"], "button");
    assert_eq!(
        pages[0]["samples"][0]["lineProfile"]["characters"],
        json!([5, 4])
    );
    assert_eq!(
        pages[0]["samples"][0]["change"],
        json!({"lines":0,"anchorTop":0})
    );
    let next = &pages[1]["samples"][0];
    assert_eq!(next["change"], json!({"lines":-1,"anchorTop":-32}));
    assert_eq!(next["anchor"]["inViewport"], 100);
    assert_eq!(pages[2]["samples"][0]["anchor"]["visible"], false);
    assert!(pages[2]["samples"][0]["change"]["anchorTop"].is_null());
    assert!(!result.to_string().contains("Private action"));
}
