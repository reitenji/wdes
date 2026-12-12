use std::fs;
use std::path::Path;
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use serde_json::{json, Value};
use tiny_http::{Header, Response, Server};

const PRIVATE: &str = "fixture-only-private-string";
const PAGE: &str = r#"<!doctype html><meta charset=utf-8>
<input id=name>
<select id=city><option value="x">Other</option><option value="y">Local</option></select>
<input type=checkbox id=ok>
<button style="display:block;margin-top:900px" onclick="document.querySelector('output').textContent='Ready'">Go</button>
<div style="overflow:hidden;width:120px"><output style="display:block;width:200px">Pending</output></div>"#;

fn project() -> tempfile::TempDir {
    let dir = tempfile::tempdir().unwrap();
    for file in ["a.html", "b.html"] {
        fs::write(dir.path().join(file), PAGE).unwrap();
    }
    dir
}

fn review(root: &Path, mode: &str) -> Command {
    let mut cmd = Command::new(env!("CARGO_BIN_EXE_wdes-native"));
    cmd.args([mode, "--project"])
        .arg(root)
        .args(["--page", "a.html", "--out"])
        .arg(root.join("report.html"));
    cmd
}

fn journey(root: &Path, steps: Value) -> Command {
    fs::write(root.join("flow.json"), json!({"steps":steps}).to_string()).unwrap();
    let mut cmd = review(root, "journey");
    cmd.args(["--flow", "flow.json"]);
    cmd
}

fn reject(cmd: &mut Command, expected: &str) {
    let output = cmd.env("PATH", "").output().unwrap();
    assert_eq!(output.status.code(), Some(2));
    let error = String::from_utf8(output.stderr).unwrap();
    assert!(error.contains(expected), "{error}");
    assert!(output.stdout.is_empty());
}

#[test]
fn validates_task_scope_and_groups_before_launch() {
    let dir = project();
    let root = dir.path();
    let action = json!({"action":"fill","selector":"#name","value":PRIVATE});
    let assertion = json!({"action":"expect_visible","selector":"#name"});
    reject(&mut journey(root, json!([action, action])), "assertion");
    reject(&mut journey(root, json!([assertion, assertion])), "action");
    reject(
        &mut journey(
            root,
            json!([{"action":"exec","selector":"body"}, assertion]),
        ),
        "Unknown action",
    );
    reject(
        &mut journey(
            root,
            json!([{"action":"click","selector":"body","value":"unused"},assertion]),
        ),
        "Unexpected fields",
    );
    reject(
        journey(root, json!([action, assertion])).args(["--viewports", "320x640,320x640"]),
        "Duplicate viewport",
    );
    reject(
        review(root, "consistency").args(["--page", "a.html"]),
        "distinct",
    );
    reject(
        review(root, "consistency").args(["--page", "https://example.org/"]),
        "local",
    );
    reject(
        review(root, "consistency").args([
            "--page",
            "b.html",
            "--group",
            "links=a",
            "--group",
            "links=button",
        ]),
        "Duplicate group",
    );
    assert!(!root.join("report.html").exists());
    fs::write(root.join("report.html"), "existing").unwrap();
    reject(&mut journey(root, json!([action, assertion])), "new .html");
    assert_eq!(
        fs::read_to_string(root.join("report.html")).unwrap(),
        "existing"
    );
}

fn report(cmd: &mut Command, root: &Path, exit: i32) -> Value {
    let output = cmd.output().unwrap();
    assert_eq!(
        output.status.code(),
        Some(exit),
        "{}",
        String::from_utf8_lossy(&output.stderr)
    );
    let html = fs::read_to_string(root.join("report.html")).unwrap();
    assert!(!html.contains("<script"));
    for stream in [&output.stdout[..], &output.stderr[..], html.as_bytes()] {
        assert!(!String::from_utf8_lossy(stream).contains(PRIVATE));
    }
    serde_json::from_slice(&output.stdout).unwrap()
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn task_records_geometry_across_sizes_without_input_values() {
    let dir = project();
    let root = dir.path();
    let mut cmd = journey(
        root,
        json!([
            {"action":"fill","selector":"#name","value":PRIVATE},
            {"action":"expect_value","selector":"#name","value":PRIVATE},
            {"action":"press","selector":"#name","key":"Tab"},
            {"action":"expect_focus","selector":"#city"},
            {"action":"select","selector":"#city","value":"y"},
            {"action":"expect_value","selector":"#city","value":"y"},
            {"action":"check","selector":"#ok"},
            {"action":"uncheck","selector":"#ok"},
            {"action":"click","selector":"button"},
            {"action":"expect_text","selector":"output","value":"Ready"}
        ]),
    );
    let result = report(&mut cmd, root, 0);
    assert_eq!(result["passed"], true);
    let runs = result["runs"].as_array().unwrap();
    assert_eq!(runs.len(), 2);
    for run in runs {
        let steps = run["steps"].as_array().unwrap();
        assert_eq!(steps.len(), 10);
        assert!(steps[8]["geometry"]["friction"]
            .as_array()
            .unwrap()
            .contains(&json!("below-fold")));
        assert!(steps[9]["geometry"]["friction"]
            .as_array()
            .unwrap()
            .contains(&json!("container-clip")));
    }
    assert_eq!(fs::read_to_string(root.join("a.html")).unwrap(), PAGE);
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn failed_expectation_stops_task_and_hides_expected_and_actual_values() {
    let dir = project();
    let root = dir.path();
    let mut cmd = journey(
        root,
        json!([
            {"action":"fill","selector":"#name","value":PRIVATE},
            {"action":"expect_value","selector":"#name","value":format!("wrong-{PRIVATE}")},
            {"action":"expect_visible","selector":"button"}
        ]),
    );
    let result = report(cmd.args(["--viewports", "375x700"]), root, 1);
    assert_eq!(result["passed"], false);
    let run = &result["runs"][0];
    assert_eq!(run["steps"].as_array().unwrap().len(), 2);
    let failure = &run["steps"][1];
    assert_eq!(failure["step"], 2);
    assert_eq!(failure["passed"], false);
    assert!(failure["reason"]
        .as_str()
        .unwrap()
        .contains("Expected state"));
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn rejects_posts_external_requests_and_redirects_in_a_local_task() {
    let dir = project();
    let root = dir.path();
    let server = Server::http("127.0.0.1:0").unwrap();
    let other = Server::http("127.0.0.1:0").unwrap();
    let foreign = format!("http://{}/data", other.server_addr());
    let html = format!(
        r#"<!doctype html><button>Test</button><output>Pending</output>
        <script>document.querySelector("button").onclick = async () => {{
            const attempts = [fetch("/write", {{method:"POST"}}), fetch("/redirect"), fetch("{foreign}")];
            const states = await Promise.allSettled(attempts);
            if (states.every(s=>s.status==="rejected")) document.querySelector("output").textContent="Blocked";
        }};</script>"#
    );
    let flow = json!({"steps":[
        {"action":"click","selector":"button"},
        {"action":"expect_text","selector":"output","value":"Blocked"}
    ]});
    fs::write(root.join("flow.json"), flow.to_string()).unwrap();
    let mut cmd = Command::new(env!("CARGO_BIN_EXE_wdes-native"));
    cmd.current_dir(root).args([
        "journey",
        "--page",
        &format!("http://{}/", server.server_addr()),
        "--out",
        "report.html",
        "--flow",
        "flow.json",
        "--viewports",
        "375x700",
    ]);
    let stop = AtomicBool::new(false);
    let output = std::thread::scope(|scope| {
        scope.spawn(|| {
            while !stop.load(Ordering::Relaxed) {
                if let Some(request) = server.recv_timeout(Duration::from_millis(100)).unwrap() {
                    let response = match request.url() {
                        "/" => Response::from_string(&html)
                            .with_header(Header::from_bytes("Content-Type", "text/html").unwrap()),
                        "/redirect" => Response::from_string("")
                            .with_status_code(302)
                            .with_header(Header::from_bytes("Location", foreign.as_str()).unwrap()),
                        "/write" => panic!("POST reached the server"),
                        _ => Response::from_string("").with_status_code(404),
                    };
                    request.respond(response).unwrap();
                }
            }
        });
        let response = cmd.output();
        stop.store(true, Ordering::Relaxed);
        response.unwrap()
    });
    assert!(output.status.success(), "{output:?}");
    assert!(other.try_recv().unwrap().is_none());
    let result: Value = serde_json::from_slice(&output.stdout).unwrap();
    assert_eq!(result["runs"][0]["blockedRequests"], 3);
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn default_groups_keep_variants_separate_and_skip_identical_style_sets() {
    let dir = project();
    let root = dir.path();
    let base = r#"<!doctype html><style>
        button {font-size:18px} button[data-wdes-group="quiet"] {font-size:14px}
        p {color:navy} .meta {color:olive}
        </style>
        <button data-wdes-group="primary">Save</button>
        <p class=meta>Section</p><p>Description</p>"#;
    fs::write(root.join("a.html"),format!(r#"{base}<button data-wdes-group="quiet">Clear</button><button disabled style="font-size:10px">Go</button>"#)).unwrap();
    fs::write(
        root.join("b.html"),
        format!(r#"{base}<button disabled style="font-size:16px">Go</button>"#),
    )
    .unwrap();
    let mut cmd = review(root, "consistency");
    cmd.args(["--page", "b.html", "--viewports", "375x700"]);
    let result = report(&mut cmd, root, 0);
    let findings = result["runs"][0]["findings"].as_array().unwrap();
    assert!(!findings.is_empty());
    assert!(findings
        .iter()
        .all(|f| f["group"] == "button" && f["state"] == "disabled"));
    let size = findings
        .iter()
        .find(|f| f["property"] == "font-size")
        .unwrap();
    assert_eq!(size["reference"], "10px");
    assert_eq!(size["basis"], "first-observed");
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn consistency_samples_real_states_and_counts_pages_once_per_value() {
    let dir = project();
    let root = dir.path();
    let button = "<button class=primary>Save</button>";
    let page = format!("<style>button{{font-size:18px}} button:hover{{background-color:blue}} button:focus{{outline-width:5px}}</style>{button}<button>Cancel</button>");
    for file in ["b.html", "c.html"] {
        fs::write(root.join(file), &page).unwrap();
    }
    let outlier = format!("<style>button{{font-size:12px}} button:hover{{background-color:red}} button:focus{{outline-width:3px}}</style>{}",button.repeat(3));
    fs::write(root.join("a.html"), outlier).unwrap();
    let mut cmd = review(root, "consistency");
    cmd.args([
        "--page",
        "b.html",
        "--page",
        "c.html",
        "--group",
        "primary=button.primary",
        "--viewports",
        "375x700",
    ]);
    let result = report(&mut cmd, root, 0);
    let run = &result["runs"][0];
    assert_eq!(run["shared"], 3);
    let findings = run["findings"].as_array().unwrap();
    assert!(findings.iter().all(|f| f["group"] == "primary"));
    for (state, property, value) in [
        ("rest", "font-size", "18px"),
        ("hover", "background-color", "rgb(0, 0, 255)"),
        ("focus", "outline-width", "5px"),
    ] {
        let diff = findings
            .iter()
            .find(|f| f["state"] == state && f["property"] == property)
            .unwrap();
        assert_eq!(diff["reference"], value);
        assert_eq!(diff["basis"], "most-pages");
        assert_eq!(diff["options"][0]["examples"].as_array().unwrap().len(), 2);
        let outlier = &diff["options"][1]["examples"][0];
        assert_eq!(outlier["page"], 1);
        assert!(outlier["selector"].as_str().unwrap().contains("button"));
    }
}
