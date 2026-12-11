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
    for key in ["name", "description", "version"] {
        assert_eq!(manifest[key], compat[key]);
    }
    assert_eq!(manifest["version"], env!("CARGO_PKG_VERSION"));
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
