use std::{fs, path::Path, process::Command};

use anyhow::Result;
use serde_json::{json, Value};
use tempfile::tempdir;
use wdes_native::util::{canonical, digest, parse_json, read_json, write_json};

fn policy(gate: &str, check: Value) -> Value {
    let mut p = json!({"project":"sample","scope":"save","gates":{}});
    for i in 1..=7 {
        p["gates"][format!("QG-{i:02}")] = json!({"not_applicable":"Outside sample"});
    }
    p["gates"][gate] = json!({"checks":[check]});
    p
}

fn cli(dir: &Path, args: &[&str], code: i32) -> Result<()> {
    let out = Command::new(env!("CARGO_BIN_EXE_wdes-native"))
        .current_dir(dir)
        .args(args)
        .output()?;
    assert_eq!(out.status.code(), Some(code), "{out:?}");
    if code == 2 {
        assert_eq!(
            parse_json(&out.stderr)?["decision"],
            "insufficient_evidence"
        );
    }
    Ok(())
}

// Recompute the manifest so reassessment must check the contents, not just the hash.
fn reassess(dir: &Path, data: &Value, code: i32) -> Result<()> {
    let bytes = serde_json::to_vec(data)?;
    fs::write(dir.join("out/check.json"), &bytes)?;
    let path = dir.join("out/run.json");
    let mut run = read_json(&path)?;
    run["records"][0]["sha256"] = json!(digest(&bytes));
    fs::write(path, serde_json::to_vec(&run)?)?;
    cli(dir, &["assess", "out", "--policy", "policy.json"], code)
}

fn audit(dir: &Path, policy: Value, code: i32) -> Result<Value> {
    write_json(&dir.join("policy.json"), &policy)?;
    cli(
        dir,
        &[
            "audit",
            "--project",
            ".",
            "--policy",
            "policy.json",
            "--out",
            "out",
            "--run-commands",
        ],
        code,
    )?;
    read_json(&dir.join("out/check.json"))
}

#[test]
fn budget_must_cover_the_requested_files_and_report_an_excess() -> Result<()> {
    let tmp = tempdir()?;
    let dir = tmp.path();
    fs::write(dir.join("app.css"), "abc")?;
    let p = policy(
        "QG-06",
        json!({"id":"check","type":"budget","target":"app","files":["app.css"],"max_bytes":2}),
    );
    let data = audit(dir, p, 1)?;
    reassess(dir, &data, 1)?;
    let mut changed = data.clone();
    changed["findings"] = json!([data["findings"][0], data["findings"][0]]);
    reassess(dir, &changed, 2)?;
    changed["findings"] = json!([]);
    reassess(dir, &changed, 2)?;
    changed["measurements"] = json!({"bytes":{"other.css":2},"total_bytes":2,"budget":2});
    reassess(dir, &changed, 2)?;
    changed["measurements"] = json!({"bytes":{"app.css":3},"total_bytes":3,"budget":4});
    reassess(dir, &changed, 2)?;
    changed = data;
    changed["findings"][0]["domain"] = json!("advisory");
    reassess(dir, &changed, 2)
}

#[test]
fn review_rejection_cannot_be_dropped() -> Result<()> {
    let tmp = tempdir()?;
    let dir = tmp.path();
    fs::write(dir.join("app.css"), "abc")?;
    write_json(
        &dir.join("review.json"),
        &json!({
            "target":"app","reviewer":"QA","revision":"v1","decision":"reject",
            "observation":"Button hidden","files":{"app.css":digest(b"abc")}
        }),
    )?;
    let p = policy(
        "QG-07",
        json!({"id":"check","type":"review","target":"app","files":["app.css"],"reviewer":"QA","file":"review.json"}),
    );
    let mut data = audit(dir, p, 1)?;
    reassess(dir, &data, 1)?;
    data["findings"] = json!([]);
    reassess(dir, &data, 2)
}

#[test]
fn nonzero_or_timed_out_command_is_not_complete() -> Result<()> {
    let tmp = tempdir()?;
    let dir = tmp.path();
    let p = policy(
        "QG-01",
        json!({"id":"check","type":"command","target":"app","argv":["git","--version"]}),
    );
    let mut data = audit(dir, p, 0)?;
    data["commands"][0]["exit"] = json!(1);
    reassess(dir, &data, 2)?;
    data["commands"][0]["exit"] = json!(0);
    data["commands"][0]["timeout"] = json!(true);
    reassess(dir, &data, 2)
}

#[test]
fn browser_findings_must_agree_with_raw_observations() -> Result<()> {
    let tmp = tempdir()?;
    let dir = tmp.path();
    let out = dir.join("out");
    fs::create_dir(&out)?;
    let mut p = policy(
        "QG-03",
        json!({"id":"check","type":"browser","target":"app",
            "url":"app.html","ready":"main","route":"/app.html","viewport":[320,640],"flow":"save",
            "axe_rules":["button-name"],"steps":[{"action":"click","selector":"button"},{"action":"expect_visible","selector":"output"}]
        }),
    );
    p["coverage"] =
        json!({"routes":["/app.html"],"viewports":[[320,640]],"flows":{"/app.html":["save"]}});
    write_json(&dir.join("policy.json"), &p)?;
    write_json(&out.join("policy.json"), &p)?;
    write_json(
        &out.join("run.json"),
        &json!({"schema":2,"project":"sample","policy":canonical(&p),"records":[{"id":"check"}]}),
    )?;
    let mut data = json!({"id":"check","gate":"QG-03","type":"browser","target":"app","state":"complete",
        "tool":"Playwright Chromium","version":"test","findings":[],"detail":"",
        "commands":[{"argv":["node","-e","fixture"],"exit":0,"stdout":"check-browser.out","stderr":"check-browser.err"}],
        "artifacts":{"check-browser.err":digest(b"")},"measurements":{"opened_path":"/app.html","flow_state":"passed"}});
    fs::write(out.join("check-browser.err"), b"")?;
    let mut raw = json!({"version":"test","measurements":{"opened_path":"/app.html"},"failures":[],"gaps":[],"unnamed":[]});
    let check = |data: &mut Value, raw: &Value, code| -> Result<()> {
        for (file, value) in [("check-browser.out", raw), ("check-axe.json", &raw["axe"])] {
            let bytes = serde_json::to_vec(value)?;
            fs::write(out.join(file), &bytes)?;
            data["artifacts"][file] = json!(digest(&bytes));
        }
        reassess(dir, data, code)
    };
    raw["axe"] =
        json!({"violations":[],"passes":[],"incomplete":[],"inapplicable":[{"id":"button-name"}]});
    check(&mut data, &raw, 2)?;
    raw["axe"] =
        json!({"violations":[],"passes":[{"id":"button-name","nodes":[{}]}],"incomplete":[]});
    check(&mut data, &raw, 0)?;
    raw["failures"] = json!([{"selector":"output","action":"expect_visible","message":"hidden"}]);
    check(&mut data, &raw, 2)?;
    data["measurements"]["flow_state"] = json!("failed");
    reassess(dir, &data, 2)?;
    data["findings"] = json!([{"rule":"ENG-008","native":"state-visibility","location":"app","anchor":"output",
        "message":"hidden","severity":"high","confidence":"confirmed","domain":"product"}]);
    reassess(dir, &data, 1)
}

#[test]
fn snapshot_requires_the_approved_pixels_and_any_visual_change_finding() -> Result<()> {
    let tmp = tempdir()?;
    let dir = tmp.path();
    let out = dir.join("out");
    fs::create_dir(&out)?;
    let p = policy(
        "QG-05",
        json!({"id":"check","type":"browser","target":"app","viewport":[320,640],
        "url":"app.html","snapshot":{"baseline":"approved.png"}}),
    );
    write_json(&dir.join("policy.json"), &p)?;
    write_json(&out.join("policy.json"), &p)?;
    write_json(
        &out.join("run.json"),
        &json!({"schema":2,"project":"sample","policy":canonical(&p),"records":[{"id":"check"}]}),
    )?;
    let mut data = json!({"id":"check","gate":"QG-05","type":"browser","target":"app","state":"complete",
        "tool":"Playwright Chromium","version":"test","findings":[],"commands":[{"argv":["node","-e","fixture"],
        "exit":0,"stdout":"check-browser.out","stderr":"check-browser.err"}],
        "artifacts":{},"measurements":{"opened_path":"/app.html"}});
    let mut meta = json!({"viewport":[320,640],"target":"app","version":"test","theme":"light","locale":"en-US"});
    let raw = json!({"version":"test","measurements":data["measurements"],"failures":[],"gaps":[],"unnamed":[]});
    let mut png = Vec::new();
    let mut encoder = png::Encoder::new(&mut png, 320, 640);
    encoder.set_color(png::ColorType::Rgba);
    encoder
        .write_header()?
        .write_image_data(&vec![0; 320 * 640 * 4])?;
    for (name, bytes) in [
        ("check-browser.err", vec![]),
        ("check-browser.out", serde_json::to_vec(&raw)?),
        ("check-screen.png", png),
        ("check-screen.json", serde_json::to_vec(&meta)?),
    ] {
        fs::write(out.join(name), &bytes)?;
        data["artifacts"][name] = json!(digest(&bytes));
    }
    reassess(dir, &data, 2)?;
    let approved = json!({"width":320,"height":640,"rgb_sha256":digest(&vec![0;320*640*3])});
    data["measurements"]["snapshot_baseline"] = approved.clone();
    reassess(dir, &data, 0)?;
    data["measurements"]["snapshot_baseline"]["width"] = json!(321);
    reassess(dir, &data, 2)?;
    data["measurements"]["snapshot_baseline"] = approved.clone();
    data["measurements"]["snapshot_baseline"]["rgb_sha256"] =
        json!(digest(&vec![1; 320 * 640 * 3]));
    reassess(dir, &data, 2)?;
    data["findings"] = json!([{"rule":"RWD-001","native":"visual-change","location":"app","anchor":"[320, 640]",
        "message":"Rendered pixels differ from approved snapshot","severity":"medium","confidence":"confirmed","domain":"project"}]);
    reassess(dir, &data, 1)?;
    data["findings"] = json!([]);
    data["measurements"]["snapshot_baseline"] = approved;
    meta["theme"] = json!("dark");
    let bytes = serde_json::to_vec(&meta)?;
    fs::write(out.join("check-screen.json"), &bytes)?;
    data["artifacts"]["check-screen.json"] = json!(digest(&bytes));
    reassess(dir, &data, 2)
}
