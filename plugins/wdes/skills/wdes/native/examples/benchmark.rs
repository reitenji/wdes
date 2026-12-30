//! Run the WDES adapter fixtures and retain each result and evidence bundle.
#[path = "../tests/support/mod.rs"]
mod support;

use std::fs;
use std::path::{Path, PathBuf};
use std::time::Instant;

use anyhow::{ensure, Context, Result};
use clap::Parser;
use serde_json::{json, Value};
use wdes_native::audit::audit;
use wdes_native::evidence::assess;
use wdes_native::util::{read_json, write_json};

const PASS: &str = "eligible_for_scoped_review";
const BLOCKED: &str = "blocked";
const INCOMPLETE: &str = "insufficient_evidence";

#[derive(Parser)]
struct Args {
    /// New directory for the fixture bundles, measurements and summary.
    #[arg(long)]
    out: PathBuf,
    /// Local HTTP fixture port. Zero selects a free port.
    #[arg(long, default_value_t = 0)]
    port: u16,
}

fn policy(case: &str, gate: &str, checks: Vec<Value>) -> Value {
    let mut gates = json!({});
    for i in 1..=7 {
        gates[format!("QG-{i:02}")] =
            json!({"not_applicable":"Outside this individual benchmark case"});
    }
    gates[gate] = json!({"checks":checks});
    json!({"project":"wdes-fixtures","scope":case,"gates":gates})
}

fn browser(base: &str, case: &str, options: Value) -> Value {
    let mut check = json!({
        "id":case.to_lowercase(), "type":"browser", "target":format!("settings/{case}"),
        "url":format!("{base}/settings.html?fixture={case}"), "viewport":[320,720], "ready":"main"
    });
    for (key, value) in options.as_object().expect("fixture options") {
        check[key] = value.clone();
    }
    check
}

struct Suite {
    fixture: PathBuf,
    out: PathBuf,
    cases: Vec<Value>,
}

impl Suite {
    fn run(
        &mut self,
        case: &str,
        gate: &str,
        checks: Vec<Value>,
        expected: &str,
        rule: Option<&str>,
        baseline: Option<&Path>,
    ) -> Result<()> {
        let mut plan = policy(case, gate, checks);
        if case == "F10" {
            plan["allow_existing_noncritical"] = json!(true);
        }
        let bundle = if baseline.is_some() {
            self.out.join(format!("{case}-current"))
        } else {
            self.out.join(case)
        };
        let started = Instant::now();
        let result = audit(&self.fixture, &plan, &bundle, baseline, false)?;
        let findings = result["findings"].as_array().context("Missing findings")?;
        let mut matched = result["decision"] == expected
            && rule.is_none_or(|id| findings.iter().any(|f| f["rule"] == id));
        // A correct decision can still mask duplicate reports or a lost comparison.
        matched &= match case {
            "F09" => {
                findings.len() == 1
                    && findings[0]["sources"]
                        .as_array()
                        .is_some_and(|a| a.len() == 2)
            }
            "F10" if baseline.is_some() => result["findings"][0]["origin"] == "existing",
            "IMPECCABLE" => !findings.is_empty() && result["gates"]["QG-02"] == "NOT RUN",
            _ => true,
        };
        let native: Vec<_> = findings
            .iter()
            .flat_map(|finding| finding["sources"].as_array().into_iter().flatten())
            .map(|source| &source["native"])
            .collect();
        self.cases.push(json!({
            "case":case, "expected":expected, "observed":result["decision"], "match":matched,
            "findings":findings.len(), "native":native, "gaps":result["incomplete"],
            "duration_s":(started.elapsed().as_secs_f64() * 1000.).round() / 1000.
        }));
        Ok(())
    }

    fn fixtures(&mut self, base: &str) -> Result<()> {
        let page = |case, options| browser(base, case, options);
        let clean = page(
            "F01",
            json!({"axe_rules":["button-name","color-contrast"],"reflow":true}),
        );
        self.run("F01", "QG-04", vec![clean], PASS, None, None)?;
        let unnamed = page("F02", json!({"axe_rules":["button-name"]}));
        self.run(
            "F02",
            "QG-04",
            vec![unnamed.clone()],
            BLOCKED,
            Some("A11Y-002"),
            None,
        )?;
        let contrast = page("F03", json!({"axe_rules":["color-contrast"]}));
        self.run(
            "F03",
            "QG-04",
            vec![contrast],
            BLOCKED,
            Some("A11Y-003"),
            None,
        )?;
        let overflow = page("F04", json!({"reflow":true}));
        self.run(
            "F04",
            "QG-05",
            vec![overflow],
            BLOCKED,
            Some("RWD-003"),
            None,
        )?;
        let mut token = json!({
            "id":"css","type":"tokens","target":"settings/component",
            "files":["approved.css"],"properties":{"color":["var(--ink)"]}
        });
        self.run("F05", "QG-02", vec![token.clone()], PASS, None, None)?;
        token["files"] = json!(["drift.css"]);
        self.run(
            "F06",
            "QG-02",
            vec![token.clone()],
            BLOCKED,
            Some("UI-004"),
            None,
        )?;
        let submit = page(
            "F07",
            json!({"steps":[
                {"action":"press","selector":"#save","key":"Enter"},
                {"action":"expect_text","selector":"#status","value":"Kaydedildi"}
            ]}),
        );
        self.run("F07", "QG-03", vec![submit], BLOCKED, Some("ENG-005"), None)?;
        let missing = json!({"id":"missing","type":"impeccable","target":"absent file","files":["absent.css"]});
        self.run("F08", "QG-02", vec![missing], INCOMPLETE, None, None)?;
        let native = page(
            "F02",
            json!({"id":"chromium-tree","named_controls":["#save"]}),
        );
        self.run(
            "F09",
            "QG-04",
            vec![unnamed, native],
            BLOCKED,
            Some("A11Y-002"),
            None,
        )?;
        self.run(
            "F10",
            "QG-02",
            vec![token.clone()],
            BLOCKED,
            Some("UI-004"),
            None,
        )?;
        self.run(
            "F10",
            "QG-02",
            vec![token],
            PASS,
            Some("UI-004"),
            Some(&self.out.join("F10")),
        )?;
        let mut checks = Vec::new();
        for (state, label) in [
            ("empty", "Kayıt bulunamadı"),
            ("loading", "Tercihler yükleniyor"),
            ("error", "Tercihler yüklenemedi"),
        ] {
            for theme in ["light", "dark"] {
                checks.push(page(
                    "F11",
                    json!({
                        "id":format!("{state}-{theme}"), "theme":theme, "reflow":true,
                        "url":format!("{base}/settings.html?fixture=F11&state={state}"),
                        "steps":[{"action":"expect_text","selector":"#status","value":label}]
                    }),
                ));
            }
        }
        self.run("F11", "QG-05", checks, PASS, None, None)?;
        let invalid = self.out.join("F12");
        fs::create_dir(&invalid)?;
        write_json(
            &invalid.join("run.json"),
            &json!({"gates":[
                {"id":"QG-01","status":"PASS","evidence":"looks good"}
            ]}),
        )?;
        let plan = policy(
            "F12",
            "QG-01",
            vec![json!({"id":"unit","type":"command","target":"unit suite"})],
        );
        let rejected = assess(&invalid, &plan, None).is_err();
        self.cases.push(json!({
            "case":"F12", "match":rejected,"observed":if rejected { INCOMPLETE } else { "accepted" }
        }));
        let detector = json!({"id":"engine","type":"impeccable","target":"decoration","files":["detector.css"]});
        self.run(
            "IMPECCABLE",
            "QG-02",
            vec![detector],
            INCOMPLETE,
            None,
            None,
        )?;
        let perf = page("F01", json!({"dom_ready_budget_ms":10000}));
        self.run("PERF", "QG-06", vec![perf], PASS, None, None)?;
        self.visual_comparison(base)
    }

    fn visual_comparison(&mut self, base: &str) -> Result<()> {
        // Prepare the approved pair in a disposable project outside the source tree.
        let project = tempfile::tempdir()?;
        let mut shot = browser(base, "F01", json!({"snapshot":{"capture":true}}));
        let plan = policy("reference preparation", "QG-05", vec![shot.clone()]);
        let reference = self.out.join("visual-reference");
        let captured = audit(project.path(), &plan, &reference, None, false)?;
        ensure!(
            captured["decision"] == INCOMPLETE,
            "Capturing alone must not approve a screenshot"
        );
        for extension in ["png", "json"] {
            fs::copy(
                reference.join(format!("f01-screen.{extension}")),
                project.path().join(format!("approved.{extension}")),
            )
            .with_context(|| format!("Missing reference capture: {}", captured["incomplete"]))?;
        }
        shot["snapshot"] = json!({"baseline":"approved.png"});
        for (case, source, expected) in [("VIS-SAME", "F01", PASS), ("VIS-DIFF", "F03", BLOCKED)] {
            shot["url"] = json!(format!("{base}/settings.html?fixture={source}"));
            let plan = policy(case, "QG-05", vec![shot.clone()]);
            let result = audit(project.path(), &plan, &self.out.join(case), None, false)?;
            self.cases.push(json!({
                "case":case,"observed":result["decision"],"expected":expected,
                "match":result["decision"] == expected, "gaps":result["incomplete"]
            }));
        }
        Ok(())
    }
}

fn metrics(out: &Path) -> Result<Value> {
    let (mut tp, mut fp, mut missed) = (0, 0, 0);
    for (case, rule) in [
        ("F01", None),
        ("F02", Some("A11Y-002")),
        ("F03", Some("A11Y-003")),
        ("F04", Some("RWD-003")),
        ("F05", None),
        ("F06", Some("UI-004")),
        ("F07", Some("ENG-005")),
    ] {
        let result = read_json(&out.join(case).join("assessment.json"))?;
        let findings = result["findings"].as_array().context("Missing findings")?;
        let hit = rule.is_some_and(|id| findings.iter().any(|f| f["rule"] == id));
        tp += usize::from(hit);
        fp += findings.len() - usize::from(hit);
        missed += usize::from(rule.is_some() && !hit);
    }
    Ok(json!({
        "population":"F01–F07 seeded defects and clean controls", "tp":tp, "fp":fp, "fn":missed,
        "precision":(tp + fp > 0).then(|| tp as f64 / (tp + fp) as f64),
        "recall":(tp + missed > 0).then(|| tp as f64 / (tp + missed) as f64)
    }))
}

fn main() -> Result<()> {
    let args = Args::parse();
    let out = std::path::absolute(args.out)?;
    fs::create_dir_all(out.parent().context("Invalid results path")?)?;
    fs::create_dir(&out).context("Choose a new results directory")?;
    let repo = Path::new(env!("CARGO_MANIFEST_DIR"))
        .ancestors()
        .nth(5)
        .context("Missing WDES checkout")?;
    let fixture = repo.join("benchmarks/fixture");
    let base = support::serve(&fixture.join("settings.html"), args.port);
    let mut suite = Suite {
        fixture,
        out,
        cases: Vec::new(),
    };
    let run = suite.fixtures(&base);
    write_json(&suite.out.join("results.json"), &json!(suite.cases))?;
    run?;
    let summary = metrics(&suite.out)?;
    write_json(&suite.out.join("metrics.json"), &summary)?;
    println!("{summary}");
    for result in &suite.cases {
        let case = result["case"].as_str().unwrap_or_default();
        let observed = result["observed"].as_str().unwrap_or_default();
        if result["match"] == true {
            println!("{case:<12} {observed:<28} OK");
        } else {
            println!("{case:<12} {observed:<28} MISMATCH\n{result}");
        }
    }
    ensure!(
        suite.cases.iter().all(|case| case["match"] == true),
        "Benchmark results diverged"
    );
    Ok(())
}
