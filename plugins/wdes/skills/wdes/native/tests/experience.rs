mod support;

use std::fs;

use anyhow::Result;
use serde_json::{json, Value};
use tempfile::tempdir;
use wdes_native::audit::audit;
use wdes_native::evidence::{assess, policy_checks};

#[test]
#[ignore = "requires Node.js and Playwright"]
fn screenshot_retries_require_consecutive_matches() {
    let output = std::process::Command::new("node")
        .args(["--test", "tests/capture.cjs"])
        .current_dir(env!("CARGO_MANIFEST_DIR"))
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
}

const PAGE: &str = r#"<!doctype html><meta charset="utf-8">
<main>
  <label>Amount <input id="num"></label>
  <output id="out"></output><button id="save">Save</button>
  <p hidden id="hidden">Hidden</p>
  <div id="half" style="position:absolute;top:550px;height:100px">Partial</div>
  <div style="position:fixed;left:0;top:200px;width:200px;height:80px;background:red;z-index:1"></div>
  <button id="behind" style="position:absolute;left:20px;top:210px">Covered</button>
  <button id="below" style="position:absolute;top:800px">Next</button>
</main>
<script>
  document.querySelector('#num').oninput = event => {
    document.querySelector('#out').textContent = event.target.value;
  };
</script>"#;

fn plan(checks: &[Value]) -> Value {
    let mut policy = json!({
        "project":"sample", "scope":"settings", "gates":{},
        "coverage":{"routes":["/a.html","/b"], "viewports":[[320,600],[1440,900]], "flows":{"/a.html":["enter"]}}
    });
    for number in 1..=7 {
        policy["gates"][format!("QG-{number:02}")] = json!({"not_applicable":"Fixture scope"});
    }
    policy["gates"]["QG-05"] = json!({"checks": checks});
    policy
}

fn browser(base: &str) -> Value {
    json!({
        "id":"page", "type":"browser", "target":"settings", "url":format!("{base}/a.html"),
        "route":"/a.html", "ready":"main", "viewport":[320,600], "flow":"enter",
        "steps":[
            {"action":"click","selector":"#below"},
            {"action":"expect_text","selector":"#below","value":"Next"}
        ]
    })
}

#[test]
fn matrix_requires_declared_routes_viewports_and_flows() {
    let policy = plan(&[browser("http://localhost")]);
    assert!(policy_checks(&policy).is_ok());
    for (field, value) in [
        ("url", json!("http://localhost/b")),
        ("flow", json!("missing")),
        ("ready", json!(" ")),
        ("viewport", json!([320, 601])),
        ("steps", json!([{"action":"expect_visible"}])),
        (
            "steps",
            json!([{"action":"expect_text"},{"action":"click"}]),
        ),
    ] {
        let mut invalid = policy.clone();
        invalid["gates"]["QG-05"]["checks"][0][field] = value;
        assert!(policy_checks(&invalid).is_err(), "{field}");
    }
    for (field, value) in [
        ("routes", json!(["/a.html", "/a.html"])),
        ("routes", json!(["/a.html", "/b?query"])),
        ("viewports", json!([[320, 600], [320, 600]])),
        ("flows", json!({"/a.html":["enter"],"/unknown":["open"]})),
    ] {
        let mut invalid = policy.clone();
        invalid["coverage"][field] = value;
        assert!(policy_checks(&invalid).is_err(), "{field}");
    }
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn incomplete_current_check_does_not_inherit_a_baseline_exception() -> Result<()> {
    let temp = tempdir()?;
    let root = temp.path();
    let file = root.join("a.html");
    fs::write(&file, PAGE)?;
    let mut check = browser(".");
    check["named_controls"] = json!(["#save"]);
    check["first_screen"] = json!([{"id":"below","selector":"#below","required":true}]);
    let mut policy = plan(&[check]);
    policy["allow_existing_noncritical"] = json!(true);
    let base = root.join("base");
    let first = audit(root, &policy, &base, None, false)?;
    assert_eq!(first["decision"], "blocked");
    fs::write(&file, PAGE.replace("id=\"save\"", "id=\"other\""))?;
    let result = audit(root, &policy, &root.join("changed"), Some(&base), false)?;
    assert_eq!(result["findings"][0]["origin"], "unknown");
    assert_eq!(result["decision"], "blocked");
    Ok(())
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn ignored_controls_are_gaps_and_only_exposed_unnamed_controls_are_findings() -> Result<()> {
    let temp = tempdir()?;
    let root = temp.path();
    let file = root.join("a.html");
    fs::write(
        &file,
        format!("{PAGE}<button id='close' hidden aria-label='Close'></button><button id='empty'></button>"),
    )?;
    let mut check = browser(&support::serve(&file, 0));
    check["named_controls"] = json!(["#save", "#close", "#empty"]);
    let out = root.join("controls");
    audit(root, &plan(&[check]), &out, None, false)?;
    let record: Value = serde_json::from_slice(&fs::read(out.join("page.json"))?)?;
    assert_eq!(record["state"], "incomplete");
    assert!(record["detail"].as_str().unwrap().contains("#close"));
    let findings = record["findings"].as_array().unwrap();
    assert_eq!(findings.len(), 1);
    assert_eq!(findings[0]["rule"], "A11Y-002");
    assert_eq!(findings[0]["anchor"], r##"["#empty"]"##);
    Ok(())
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn geometry_coverage_and_reassessment() -> Result<()> {
    let temp = tempdir()?;
    let root = temp.path();
    let file = root.join("a.html");
    fs::write(&file, PAGE)?;
    let mut check = browser(&support::serve(&file, 0));
    check["first_screen"] = json!(["save", "below", "hidden", "half", "behind"]
        .map(|name| json!({"id":name,"selector":format!("#{name}")})));
    let policy = plan(std::slice::from_ref(&check));
    let baseline = root.join("base");
    let result = audit(root, &policy, &baseline, None, false)?;
    assert_eq!(result["decision"], "eligible_for_scoped_review", "{result}");
    let states: Vec<_> = result["first_screen"]
        .as_array()
        .unwrap()
        .iter()
        .map(|row| row["state"].as_str().unwrap())
        .collect();
    assert_eq!(states, ["full", "outside", "hidden", "partial", "covered"]);
    assert_eq!(result["first_screen"][0]["route"], "/a.html");
    assert_eq!(result["coverage"]["opened"], 1);
    assert_eq!(result["coverage"]["cells"][0]["status"], "verified");
    assert_eq!(
        result["coverage"]["flow_counts"],
        json!({"passed":1,"untested":1,"incomplete":0,"failed":0})
    );

    fs::write(&file, PAGE.replace("top:800px", "top:850px"))?;
    let later = root.join("later");
    let result = audit(root, &policy, &later, Some(&baseline), false)?;
    assert_eq!(result["first_screen"][1]["delta_top_px"], 50);
    assert_eq!(result, assess(&later, &policy, Some(&baseline))?);

    check["first_screen"][1]["required"] = json!(true);
    let required = plan(std::slice::from_ref(&check));
    let result = audit(root, &required, &root.join("required"), None, false)?;
    assert_eq!(result["decision"], "blocked", "{result}");
    check["first_screen"] = json!([{"id":"unknown","selector":".missing"}]);
    let result = audit(root, &plan(&[check]), &root.join("missing"), None, false)?;
    assert_eq!(result["decision"], "insufficient_evidence", "{result}");
    Ok(())
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn localized_numeric_inputs_and_failed_flow() -> Result<()> {
    let temp = tempdir()?;
    let root = temp.path();
    let file = root.join("a.html");
    fs::write(&file, PAGE)?;
    let base = support::serve(&file, 0);
    let cases = [
        ("tr-TR", "grouped", "1000000", "1.000.000"),
        ("en-US", "plain", "1000000", "1000000"),
        ("fr-FR", "padded", "12345", " 12\u{202f}345 "),
        ("hi-IN", "grouped", "1234567", "12,34,567"),
        ("de-DE", "decimal", "1.50", "1,50"),
        ("ar-EG", "decimal", "1.5", "١٫٥"),
        ("en-US", "invalid", "12", "12x"),
    ];
    let mut checks = Vec::new();
    for (index, (locale, variant, value, expected)) in cases.into_iter().enumerate() {
        let mut check = browser(&base);
        let method = if variant == "padded" { "paste" } else { "fill" };
        check["id"] = json!(format!("locale-{index}"));
        check["locale"] = json!(locale);
        check["steps"] = json!([
            {"action":"fill_number","selector":"#num","variant":variant,"value":value,"method":method},
            {"action":"expect_value","selector":"#num","value":expected},
            {"action":"expect_text","selector":"#out","value":expected.trim()}
        ]);
        checks.push(check);
    }
    let result = audit(root, &plan(&checks), &root.join("locales"), None, false)?;
    assert_eq!(result["decision"], "eligible_for_scoped_review", "{result}");
    let mut broken = checks.pop().unwrap();
    broken["steps"][2]["value"] = json!("Unexpected");
    let result = audit(root, &plan(&[broken]), &root.join("bad"), None, false)?;
    assert_eq!(result["coverage"]["flow_counts"]["failed"], 1, "{result}");
    assert_eq!(result["coverage"]["opened"], 1);
    assert_eq!(result["decision"], "blocked");
    Ok(())
}
