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
fn task_distinguishes_rendered_targets_from_unobstructed_ones() {
    let dir = project();
    let root = dir.path();
    fs::write(
        root.join("a.html"),
        r#"<!doctype html>
        <style>
        #price {position:fixed;bottom:0;left:0;width:120px;height:60px}
        @media(max-width:500px) {#bar {position:fixed;inset:auto 0 0;height:35px;background:white}}
        </style>
        <button onclick="document.querySelector('footer').hidden=false">Select</button>
        <output id=price><b>Updated</b></output><footer id=bar hidden></footer>"#,
    )
    .unwrap();
    let mut cmd = journey(
        root,
        json!([
            {"action":"click","selector":"button"},
            {"action":"expect_visible","selector":"#price"},
            {"action":"expect_in_view","selector":"#price"}
        ]),
    );
    let result = report(&mut cmd, root, 1);
    let phone = &result["runs"][0]["steps"];
    assert_eq!(phone[1]["passed"], true);
    assert_eq!(phone[2]["passed"], false);
    assert_eq!(phone[2]["geometry"]["visible"], 100);
    assert_eq!(phone[2]["exposure"]["state"], "partial");
    assert_eq!(phone[2]["exposure"]["exposed_samples"], 3);
    assert_eq!(result["runs"][1]["passed"], true);
    assert_eq!(result["runs"][1]["steps"][2]["exposure"]["state"], "full");
    let html = fs::read_to_string(root.join("report.html")).unwrap();
    assert!(html.contains("3/9"));
    assert!(!html.contains("Updated"));
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn task_does_not_scroll_an_offscreen_assertion_into_view() {
    let dir = project();
    let root = dir.path();
    let mut cmd = journey(
        root,
        json!([
            {"action":"fill","selector":"#name","value":PRIVATE},
            {"action":"expect_visible","selector":"button"},
            {"action":"expect_in_view","selector":"button"}
        ]),
    );
    let result = report(cmd.args(["--viewports", "390x844"]), root, 1);
    let steps = &result["runs"][0]["steps"];
    assert_eq!(steps[1]["passed"], true);
    assert_eq!(steps[2]["exposure"]["state"], "outside");
    assert_eq!(steps[2]["geometry"]["visible"], 0);
    assert_eq!(steps[2]["geometry"]["top"], steps[1]["geometry"]["top"]);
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
fn consistency_reports_the_document_root() {
    let dir = project();
    let root = dir.path();
    fs::write(root.join("b.html"), "<html style='font-size:20px'>B</html>").unwrap();
    let mut cmd = review(root, "consistency");
    cmd.args([
        "--page",
        "b.html",
        "--group",
        "page=html",
        "--viewports",
        "375x700",
    ]);
    let result = report(&mut cmd, root, 0);
    let run = &result["runs"][0];
    assert_eq!(run["shared"], 1);
    assert_eq!(
        run["findings"][0]["options"][0]["examples"][0]["selector"],
        "html"
    );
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

fn critique(root: &Path, intent: &str, lead: &str, support: &str) -> Command {
    let mut cmd = review(root, "critique");
    cmd.args(["--intent", intent, "--lead", lead, "--support", support]);
    cmd
}

#[test]
fn critique_rejects_unusable_selectors_before_launch() {
    let dir = project();
    reject(&mut critique(dir.path(), "scan", " ", "p"), "selector");
    reject(&mut critique(dir.path(), "scan", "p", "p"), "distinct");
    reject(
        critique(dir.path(), "scan", "h1", "p").args(["--peer", " "]),
        "selector",
    );
    reject(
        critique(dir.path(), "scan", "h1", "p").args(["--baseline", "a.html"]),
        "distinct",
    );
    reject(
        &mut critique(dir.path(), "other", "h1", "p"),
        "invalid value",
    );
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn critique_separates_responsive_measurements_from_task_specific_trials() {
    let dir = project();
    let root = dir.path();
    let page = format!(
        r#"<!doctype html><style>
      body {{margin:0;font:16px/24px sans-serif;color:navy}}
      header {{display:flex;flex-direction:column;gap:12px}}
      h1,p {{font:inherit;margin:0}}
      @media(min-width:700px) {{header {{flex-direction:row}} h1 {{font-weight:700}}}}
      i {{display:block;background:navy;color:white;height:30px;margin-bottom:8px}}
    </style><header><h1>Lead</h1><p>Detail</p></header>
    <i>{PRIVATE}</i><i>Two</i><i style="display:none">Hidden</i><i>Three</i>"#
    );
    fs::write(root.join("a.html"), &page).unwrap();
    let run = |intent| {
        let mut cmd = critique(root, intent, "h1", "p");
        let data = report(cmd.args(["--repeat", "i"]), root, 0);
        assert!(data.get("passed").is_none() && data.get("score").is_none());
        fs::remove_file(root.join("report.html")).unwrap();
        data
    };
    let scan = run("scan");
    let narrow = &scan["runs"][0];
    let wide = &scan["runs"][1];
    let metrics = &narrow["measurements"];
    assert_eq!(metrics["lead"]["size"], "16px");
    assert_eq!(metrics["pair"]["gapY"], 12);
    assert_eq!(wide["measurements"]["pair"]["gapX"], 12);
    assert_eq!(metrics["repeat"]["matched"], 4);
    assert_eq!(metrics["repeat"]["sampled"], 3);
    assert_eq!(metrics["repeat"]["leadColorFills"], 3);
    assert_eq!(metrics["repeat"]["verticalGaps"], json!([8, 8]));
    let has = |row: &Value, lens| {
        row["trials"]
            .as_array()
            .unwrap()
            .iter()
            .any(|t| t["lens"] == lens)
    };
    assert!(has(narrow, "typography") && !has(wide, "typography"));
    assert!(has(narrow, "color") && has(narrow, "repetition"));
    for intent in ["read", "choose"] {
        let other = run(intent);
        assert_eq!(*metrics, other["runs"][0]["measurements"]);
        assert_ne!(narrow["trials"], other["runs"][0]["trials"]);
    }
    assert_eq!(fs::read_to_string(root.join("a.html")).unwrap(), page);
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn critique_withholds_trials_for_unresolved_pairs() {
    let dir = project();
    let root = dir.path();
    fs::write(
        root.join("a.html"),
        r#"<!doctype html><style>
      @media(max-width:500px){h1{display:none}}
    </style><h1>Heading</h1><p>A</p><p>B</p>"#,
    )
    .unwrap();
    let data = report(&mut critique(root, "read", "h1", "p"), root, 0);
    assert_eq!(data["runs"][0]["measurements"]["lead"]["state"], "hidden");
    for run in data["runs"].as_array().unwrap() {
        assert_eq!(run["measurements"]["support"]["matches"], 2);
        assert!(run["measurements"].get("pair").is_none());
        assert_eq!(run["trials"], json!([]));
    }
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn critique_preserves_a_shared_edge_and_limits_repeated_samples() {
    let dir = project();
    let root = dir.path();
    let page = format!(
        r#"<!doctype html><style>
        body {{margin:0}} header {{font:24px/32px serif}} main {{font:16px/24px serif}}
        div {{height:20px;width:70px}}
        @media(min-width:700px) {{div:nth-child(odd) {{margin-left:20px}}}}
        </style><header>Section</header><main>Detail</main>{}"#,
        "<div></div>".repeat(121)
    );
    fs::write(root.join("a.html"), page).unwrap();
    let data = report(
        critique(root, "scan", "header", "main").args(["--repeat", "div"]),
        root,
        0,
    );
    let narrow = &data["runs"][0];
    let wide = &data["runs"][1];
    let repeat = &narrow["measurements"]["repeat"];
    assert_eq!(repeat["truncated"], true);
    assert_eq!(repeat["sampled"], 120);
    assert_eq!(repeat["inside"], 39);
    assert_eq!(repeat["sharedEdge"], true);
    assert_eq!(wide["measurements"]["repeat"]["sharedEdge"], false);
    assert_ne!(narrow["trials"], wide["trials"]);
    for t in narrow["trials"].as_array().unwrap() {
        assert_ne!(t["lens"], "color");
        assert_ne!(t["lens"], "spacing");
    }
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn critique_compares_the_local_pattern_and_hover_at_shared_edges() {
    let dir = project();
    let root = dir.path();
    let page = format!(
        r#"<!doctype html><style>
      nav {{display:flex}}
      button {{font:14px sans-serif;background:white;border:0;padding:10px}}
      button + button {{border-left:1px solid gray}}
      button:hover {{color:navy}}
      #trial {{font-size:24px}}
      #trial:hover {{background:lightblue}}
      @media(max-width:500px) {{button + button {{border:0}}}}
    </style><nav><button>First</button><button id="trial">{PRIVATE}</button></nav><p>Details</p>"#
    );
    fs::write(root.join("a.html"), &page).unwrap();
    fs::write(
        root.join("b.html"),
        page.replace("id=\"trial\"", "id=\"existing\""),
    )
    .unwrap();
    let data = report(
        critique(root, "choose", "#trial", "p").args([
            "--baseline",
            "b.html",
            "--peer",
            "#existing",
        ]),
        root,
        0,
    );
    let wide = &data["runs"][1];
    let comparison = &wide["measurements"]["comparison"];
    assert_eq!(comparison["rest"]["font-size"]["peer"], "14px");
    assert_eq!(comparison["rest"]["font-size"]["lead"], "24px");
    assert_eq!(comparison["lead"]["edges"], json!(["left"]));
    assert_eq!(
        comparison["lead"]["hover"]["background-color"],
        "rgb(173, 216, 230)"
    );
    assert!(comparison["peer"]["hover"]
        .get("background-color")
        .is_none());
    let has = |run: &Value, lens: &str| {
        run["trials"]
            .as_array()
            .unwrap()
            .iter()
            .any(|t| t["lens"] == lens)
    };
    assert!(has(wide, "product pattern") && has(wide, "shared edge"));
    assert!(!has(&data["runs"][0], "shared edge"));
    let html = fs::read_to_string(root.join("report.html")).unwrap();
    assert!(html.contains("24px") && html.contains("14px") && html.contains("Shared edge"));
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn critique_keeps_equivalent_states_and_declines_unreliable_peers() {
    let dir = project();
    let root = dir.path();
    fs::write(
        root.join("a.html"),
        r#"<!doctype html><style>
      div {display:flex} button {border:1px solid gray} button:hover {background:blue}
    </style><div><button id=a>A</button><button id=b>B</button><button aria-pressed=true>C</button>
    <button hidden>Hidden</button></div><p>Next</p>"#,
    )
    .unwrap();
    for (peer, state) in [
        ("#b", "compared"),
        ("button", "unresolved"),
        ("#a", "unresolved"),
        ("[hidden]", "unresolved"),
        ("[aria-pressed]", "different state"),
    ] {
        let data = report(
            critique(root, "choose", "#a", "p").args(["--peer", peer, "--viewports", "720x600"]),
            root,
            0,
        );
        let run = &data["runs"][0];
        assert_eq!(run["measurements"]["comparison"]["state"], state);
        assert!(run["trials"]
            .as_array()
            .unwrap()
            .iter()
            .all(|t| !matches!(t["lens"].as_str(), Some("product pattern" | "shared edge"))));
        fs::remove_file(root.join("report.html")).unwrap();
    }
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn critique_checks_generated_lines_and_hover_layers_without_copying_content() {
    let dir = project();
    let root = dir.path();
    let page = format!(
        r#"<!doctype html><style>
      nav {{display:flex;gap:10px}}
      button {{position:relative;border:none}}
      #item::before {{content:"";position:absolute;left:-5px;top:3px;bottom:3px;border-left:1px solid gray}}
      #item::after {{content:"{PRIVATE}";position:absolute;inset:0;background:navy;opacity:0}}
      #item:hover::after {{opacity:.5}}
    </style><nav><button id=peer>First</button><button id=item>Second</button></nav><p>Next</p>"#
    );
    fs::write(root.join("a.html"), page).unwrap();
    let data = report(
        critique(root, "choose", "#item", "p").args(["--peer", "#peer", "--viewports", "720x600"]),
        root,
        0,
    );
    let run = &data["runs"][0];
    let sample = &run["measurements"]["comparison"]["lead"];
    assert_eq!(sample["hover"]["::after opacity"], "0.5");
    assert_eq!(sample["lines"], json!(["::before"]));
    assert!(!fs::read_to_string(root.join("report.html"))
        .unwrap()
        .contains("undefined"));
    assert!(run["trials"]
        .as_array()
        .unwrap()
        .iter()
        .any(|t| t["lens"] == "shared edge"));
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn critique_reports_zero_scale_hover_and_limits_covered_samples() {
    let dir = project();
    let root = dir.path();
    fs::write(
        root.join("a.html"),
        r#"<!doctype html><style>
        #trial:hover { scale:0 }
        #peer { position:absolute; left:180px }
        </style><button id="trial">Try</button><button id="peer">Other</button><p>Next</p>
        <div style="position:fixed;inset:0 0 0 150px"></div>"#,
    )
    .unwrap();
    let result = report(
        critique(root, "choose", "#trial", "p").args(["--peer", "#peer", "--viewports", "375x700"]),
        root,
        0,
    );
    let comparison = &result["runs"][0]["measurements"]["comparison"];
    assert_eq!(comparison["lead"]["hover"]["scale"], "0");
    assert!(comparison["peer"]["hover"].is_null());
    let note = comparison["peer"]["hoverNote"].as_str().unwrap();
    assert!(note.contains("2 seconds"));
    assert!(fs::read_to_string(root.join("report.html"))
        .unwrap()
        .contains(note));
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn critique_samples_element_opacity_and_independent_hover_transforms() {
    let dir = project();
    let root = dir.path();
    fs::write(
        root.join("a.html"),
        r#"<!doctype html><style>
      button { margin:12px; padding:20px; background:white }
      #trial:hover { opacity:.55; translate:0 -2px; scale:1.1; rotate:1deg }
      #trial:hover::after { content:""; translate:0 3px }
    </style><button id="trial">Try</button><button id="peer">Other</button><p>Next</p>
    <script>
      // A short loading mask can outlast the former 750 ms hover deadline.
      if (innerWidth < 500) {
        const mask = document.createElement('div');
        mask.style.cssText = 'position:fixed;inset:0;z-index:1';
        document.body.append(mask);
        setTimeout(() => mask.remove(), 1100);
      }
    </script>"#,
    )
    .unwrap();
    let data = report(
        critique(root, "choose", "#trial", "p").args(["--peer", "#peer"]),
        root,
        0,
    );
    for run in data["runs"].as_array().unwrap() {
        let comparison = &run["measurements"]["comparison"];
        let hover = &comparison["lead"]["hover"];
        assert_eq!(hover["opacity"], "0.55");
        assert_eq!(hover["translate"], "0px -2px");
        assert_eq!(hover["scale"], "1.1");
        assert_eq!(hover["rotate"], "1deg");
        assert_eq!(hover["::after translate"], "0px 3px");
        assert_eq!(comparison["peer"]["hover"], json!({}));
        assert!(run["trials"]
            .as_array()
            .unwrap()
            .iter()
            .any(|trial| trial["lens"] == "hover"));
    }
}
