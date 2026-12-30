use std::collections::{HashMap, HashSet};
use std::{fs, path::Path};

use anyhow::{ensure, Context, Result};
use chrono::Local;
use serde_json::{json, Map, Value};

pub use crate::policy::policy_checks;
use crate::policy::{self, GATES};
use crate::util::{canonical, digest, inside, nonempty, parse_json, read_json};
use crate::{browser, coverage, engines};

const SEVERITIES: [&str; 4] = ["critical", "high", "medium", "low"];

struct Record<'a> {
    gate: &'a str,
    check: &'a Value,
    data: Value,
}

fn load_records<'a>(
    bundle: &Path,
    policy: &Value,
    checks: &[(&'a str, &'a Value)],
    config: &str,
) -> Result<Vec<Record<'a>>> {
    let run = read_json(&inside(bundle, "run.json")?)?;
    let bundled_policy = read_json(&inside(bundle, "policy.json")?)?;
    ensure!(
        run["schema"] == 2
            && run["policy"] == config
            && canonical(&bundled_policy) == config
            && run["project"] == policy["project"]
            && run
                .get("scope")
                .is_none_or(|scope| scope == &policy["scope"]),
        "Missing or mismatched run, project or policy"
    );
    let mut pending: HashMap<_, _> = checks
        .iter()
        .map(|&(gate, check)| (check["id"].as_str().unwrap_or_default(), (gate, check)))
        .collect();
    let rows = run["records"]
        .as_array()
        .filter(|rows| rows.len() == checks.len())
        .context("Run has missing, duplicate or unexpected checks")?;
    let mut records = Vec::with_capacity(rows.len());
    for row in rows {
        let id = row["id"].as_str().context("Record needs an ID")?;
        let (gate, check) = pending
            .remove(id)
            .context("Run has missing, duplicate or unexpected checks")?;
        let bytes = fs::read(inside(bundle, &format!("{id}.json"))?)?;
        ensure!(row["sha256"] == digest(&bytes), "{id}: modified evidence");
        let data = parse_json(&bytes)?;
        ensure!(
            data["id"] == id
                && data["gate"] == gate
                && data["target"] == check["target"]
                && data["type"] == check["type"],
            "{id}: evidence does not match scope"
        );
        verify_record(bundle, id, check, &data)?;
        records.push(Record { gate, check, data });
    }
    Ok(records)
}

fn verify_record(bundle: &Path, id: &str, check: &Value, data: &Value) -> Result<()> {
    ensure!(
        matches!(data["state"].as_str(), Some("complete" | "incomplete"))
            && nonempty(&data["tool"])
            && nonempty(&data["version"]),
        "{id}: invalid execution record"
    );
    let commands = data["commands"]
        .as_array()
        .with_context(|| format!("{id}: missing commands"))?;
    let findings = data["findings"]
        .as_array()
        .with_context(|| format!("{id}: missing findings"))?;
    let artifacts = data["artifacts"]
        .as_object()
        .with_context(|| format!("{id}: missing evidence metadata"))?;
    for (file, expected) in artifacts {
        let bytes = fs::read(inside(bundle, file)?)?;
        ensure!(
            expected == &digest(&bytes),
            "{id}: artifact changed: {file}"
        );
    }
    if data["state"] == "incomplete" {
        ensure!(
            nonempty(&data["detail"]),
            "{id}: incomplete result needs a reason"
        );
        return Ok(());
    }
    let artifact = |suffix: &str| -> Result<Value> {
        let file = format!("{id}-{suffix}");
        ensure!(
            artifacts.contains_key(&file),
            "{id}: missing artifact {file}"
        );
        read_json(&inside(bundle, &file)?)
    };
    let target = check["target"].as_str().context("Missing target")?;
    let metrics = &data["measurements"];
    if check["type"] == "budget" {
        let sizes = verified_files(check, &metrics["bytes"])?;
        let total = sizes
            .values()
            .try_fold(0_u64, |total, value| total.checked_add(value.as_u64()?))
            .context("Invalid byte measurements")?;
        let maximum = check["max_bytes"]
            .as_u64()
            .filter(|n| *n > 0)
            .context("Missing byte budget")?;
        ensure!(
            metrics["total_bytes"] == total && metrics["budget"] == maximum,
            "{id}: inconsistent byte measurements"
        );
        let expected = engines::budget_findings(target, total, maximum);
        verify_findings(id, findings, expected)?;
    } else if check["type"] == "review" {
        let review = artifact("review.json")?;
        let files = verified_files(check, &review["files"])?;
        ensure!(
            files.values().all(|hash| hash
                .as_str()
                .is_some_and(|s| s.len() == 64 && s.bytes().all(|c| c.is_ascii_hexdigit()))),
            "{id}: invalid reviewed file hashes"
        );
        let (tool, version, expected) = engines::review_output(check, &review, target)?;
        ensure!(
            data["tool"] == tool && data["version"] == version,
            "{id}: mismatched review"
        );
        verify_findings(id, findings, expected)?;
    } else {
        ensure!(!commands.is_empty(), "{id}: missing execution provenance");
        for command in commands {
            ensure!(
                (command["exit"] == 0 || (check["type"] == "impeccable" && command["exit"] == 2))
                    && command["timeout"] != true
                    && ["stdout", "stderr"].iter().all(|key| command[key]
                        .as_str()
                        .is_some_and(|name| artifacts.contains_key(name))),
                "{id}: incomplete command evidence"
            );
        }
        if check["type"] == "architecture" {
            let staging = metrics["staging"].as_str().map(Path::new);
            let mut git = commands.iter();
            let expected = engines::architecture_findings(check, staging, |name, argv| {
                let file = format!("{id}-{name}.out");
                let command = git.next().context("Missing Git command")?;
                ensure!(
                    command["argv"] == json!(argv) && command["stdout"] == file,
                    "{id}: mismatched Git evidence"
                );
                Ok(fs::read_to_string(inside(bundle, &file)?)?)
            })?;
            ensure!(git.next().is_none(), "{id}: unexpected Git command");
            verify_findings(id, findings, expected)?;
        }
        if check["type"] == "tokens" {
            let raw = artifact("tokens.out")?;
            ensure!(
                metrics["checked"].as_u64().is_some_and(|n| n > 0)
                    && metrics["checked"] == raw["checked"],
                "{id}: missing or inconsistent token declaration count"
            );
            let expected = engines::token_findings(&raw)?;
            verify_findings(id, findings, expected)?;
        }
        if check["type"] == "command" {
            ensure!(
                commands.len() == 1 && commands[0]["argv"] == check["argv"],
                "{id}: mismatched command"
            );
        }
    }
    if check["type"] == "browser" {
        verify_browser(id, check, metrics)?;
        let raw = artifact("browser.out")?;
        if check["axe_rules"]
            .as_array()
            .is_some_and(|rules| !rules.is_empty())
        {
            ensure!(
                artifact("axe.json")? == raw["axe"],
                "{id}: mismatched axe report"
            );
        }
        let timing = check
            .get("dom_ready_budget_ms")
            .map(|_| artifact("timing.json"))
            .transpose()?;
        let (mut observed, mut expected) = browser::verified_flow(check, raw, timing)?;
        if let Some(snapshot) = check.get("snapshot") {
            let file = format!("{id}-screen.png");
            let version = data["version"]
                .as_str()
                .context("Missing browser version")?;
            ensure!(
                nonempty(&snapshot["baseline"])
                    && artifacts.contains_key(&file)
                    && artifact("screen.json")? == browser::snapshot_meta(check, version),
                "{id}: missing or mismatched snapshot evidence"
            );
            let approved = &metrics["snapshot_baseline"];
            browser::compare_snapshot(check, approved, &inside(bundle, &file)?, &mut expected)?;
            observed["snapshot_baseline"] = approved.clone();
        }
        ensure!(
            &observed == metrics,
            "{id}: mismatched browser measurements"
        );
        verify_findings(id, findings, expected)?;
    }
    Ok(())
}

fn verified_files<'a>(check: &Value, measured: &'a Value) -> Result<&'a Map<String, Value>> {
    let files = check["files"].as_array().context("Missing file list")?;
    let names: HashSet<_> = files.iter().filter_map(Value::as_str).collect();
    let values = measured.as_object().context("Missing measured files")?;
    ensure!(
        !names.is_empty()
            && names.len() == files.len()
            && names.len() == values.len()
            && names.iter().all(|name| values.contains_key(*name)),
        "Measured files differ from policy"
    );
    Ok(values)
}

fn verify_findings(id: &str, findings: &[Value], expected: Vec<Value>) -> Result<()> {
    ensure!(
        findings.len() == expected.len(),
        "{id}: inconsistent finding count"
    );
    // Preserve critical escalations.
    for (i, mut item) in expected.into_iter().enumerate() {
        let actual = findings
            .get(i)
            .with_context(|| format!("{id}: missing finding"))?;
        if actual["severity"] == "critical" {
            item["severity"] = json!("critical");
        }
        ensure!(
            *actual == item,
            "{id}: finding contradicts underlying evidence"
        );
    }
    Ok(())
}

fn verify_browser(id: &str, check: &Value, data: &Value) -> Result<()> {
    if let Some(targets) = check["first_screen"].as_array() {
        let rows = data["first_screen"]
            .as_array()
            .filter(|rows| rows.len() == targets.len())
            .context("Missing first-screen measurements")?;
        for (target, row) in targets.iter().zip(rows) {
            ensure!(
                row["id"] == target["id"]
                    && row["selector"] == target["selector"]
                    && matches!(
                        row["state"].as_str(),
                        Some("hidden" | "outside" | "covered" | "partial" | "full")
                    )
                    && ["top_px", "bottom_px", "distance_below_px"]
                        .iter()
                        .all(|key| row[key].is_i64())
                    && row["exposed_samples"].as_u64().is_some_and(|n| n <= 9)
                    && row["intersection_ratio"]
                        .as_f64()
                        .is_some_and(|r| (0.0..=1.0).contains(&r)),
                "Incomplete first-screen evidence: {}",
                target["id"]
            );
        }
    }
    if let Some(route) = check.get("route") {
        ensure!(
            &data["opened_path"] == route,
            "{id}: missing route readiness evidence"
        );
    }
    if check.get("flow").is_some() {
        ensure!(
            matches!(data["flow_state"].as_str(), Some("passed" | "failed")),
            "{id}: missing flow outcome"
        );
    }
    let numbers: Vec<_> = check["steps"]
        .as_array()
        .into_iter()
        .flatten()
        .filter(|step| step["action"] == "fill_number")
        .collect();
    if !numbers.is_empty() {
        let inputs = data["number_inputs"]
            .as_array()
            .map(Vec::as_slice)
            .unwrap_or_default();
        let locale = check["locale"].as_str().unwrap_or("en-US");
        ensure!(
            inputs.len() == numbers.len()
                && numbers.iter().zip(inputs).all(|(step, observed)| {
                    step["variant"] == observed["variant"]
                        && observed["method"] == step["method"].as_str().unwrap_or("fill")
                        && observed["locale"] == locale
                        && nonempty(&observed["value"])
                }),
            "{id}: missing localized input evidence"
        );
    }
    Ok(())
}

fn first_screen(record: &Record<'_>, old: Option<&Value>, output: &mut Vec<Value>) -> Result<()> {
    let data = &record.data;
    let check = record.check;
    let metrics = &data["measurements"];
    let route = check
        .get("route")
        .or_else(|| metrics.get("opened_path"))
        .unwrap_or(&check["target"]);
    let previous = old
        .filter(|prior| {
            data["state"] == "complete"
                && prior["state"] == "complete"
                && prior["version"] == data["version"]
        })
        .and_then(|prior| prior["measurements"]["first_screen"].as_array());
    let prior_tops: HashMap<_, _> = previous
        .into_iter()
        .flatten()
        .filter_map(|row| Some((row["id"].as_str()?, row["top_px"].as_i64()?)))
        .collect();
    for target in metrics["first_screen"].as_array().into_iter().flatten() {
        let id = target["id"].as_str().context("Missing first-screen id")?;
        let delta = prior_tops
            .get(id)
            .and_then(|top| target["top_px"].as_i64()?.checked_sub(*top));
        let mut row = target
            .as_object()
            .context("Invalid first-screen result")?
            .clone();
        row.insert("check".into(), data["id"].clone());
        row.insert("route".into(), route.clone());
        row.insert("target".into(), check["target"].clone());
        row.insert("viewport".into(), check["viewport"].clone());
        row.insert("delta_top_px".into(), json!(delta));
        output.push(Value::Object(row));
    }
    Ok(())
}

struct Source<'a> {
    record: &'a Record<'a>,
    item: &'a Value,
    severity: usize,
    signature: String,
}

impl Source<'_> {
    fn report(&self) -> Value {
        let data = &self.record.data;
        let item = self.item;
        json!({
            "check":data["id"], "engine":data["tool"], "version":data["version"],
            "native":item["native"], "location":item["location"], "message":item["message"],
            "severity":item["severity"], "confidence":item["confidence"],
            "evidence":format!("{}.json", data["id"].as_str().unwrap_or_default()), "gate":self.record.gate,
        })
    }
}

struct Group<'a> {
    fingerprint: String,
    sources: Vec<Source<'a>>,
}

impl Group<'_> {
    fn signatures(&self) -> HashSet<&str> {
        self.sources.iter().map(|s| s.signature.as_str()).collect()
    }

    fn origin(&self, old: Option<&Group<'_>>, previous: &HashMap<&str, &Value>) -> &'static str {
        let comparable = self.sources.iter().all(|source| {
            let current = &source.record.data;
            let name = current["id"].as_str().unwrap_or_default();
            current["state"] == "complete"
                && previous.get(name).is_some_and(|prior| {
                    prior["state"] == "complete"
                        && prior["version"] == current["version"]
                        && prior["tool"] == current["tool"]
                })
        });
        if !comparable {
            return "unknown";
        }
        match old {
            None => "new",
            Some(group) if group.signatures() == self.signatures() => "existing",
            _ => "unknown",
        }
    }
}

fn group_findings<'a>(records: &'a [Record<'a>], config: &str) -> Result<Vec<Group<'a>>> {
    // Keep the first observed order, including findings combined across multiple engines.
    let mut indices = HashMap::new();
    let mut groups = Vec::new();
    for record in records {
        let data = &record.data;
        let signature = canonical(&json!([
            data["id"],
            data["tool"],
            data["version"],
            record.check,
            config
        ]));
        for item in data["findings"].as_array().context("Missing findings")? {
            let severity = SEVERITIES
                .iter()
                .position(|&name| item["severity"] == name)
                .context("Invalid finding severity")?;
            ensure!(
                ["native", "message", "location"]
                    .iter()
                    .all(|k| nonempty(&item[k]))
                    && item["anchor"].is_string()
                    && item.get("rule").is_some_and(|r| r.is_null() || nonempty(r))
                    && matches!(item["confidence"].as_str(), Some("confirmed" | "suspected"))
                    && matches!(
                        item["domain"].as_str(),
                        Some("project" | "product" | "advisory")
                    ),
                "Incomplete finding"
            );
            let rule = if item["rule"].is_null() {
                &item["native"]
            } else {
                &item["rule"]
            };
            let fingerprint = canonical(&json!([rule, item["location"], item["anchor"]]));
            let index = indices.entry(fingerprint.clone()).or_insert_with(|| {
                groups.push(Group {
                    fingerprint,
                    sources: Vec::new(),
                });
                groups.len() - 1
            });
            groups[*index].sources.push(Source {
                record,
                item,
                severity,
                signature: signature.clone(),
            });
        }
    }
    Ok(groups)
}

pub fn assess(bundle: &Path, policy: &Value, baseline: Option<&Path>) -> Result<Value> {
    let validated = policy::validate(policy)?;
    let config = canonical(policy);
    let records = load_records(bundle, policy, &validated.checks, &config)?;
    // Recheck raw baseline records and artifacts. Exported assessments may be stale.
    let prior = baseline
        .map(|path| load_records(path, policy, &validated.checks, &config))
        .transpose()?
        .unwrap_or_default();
    let previous: HashMap<_, _> = prior
        .iter()
        .map(|r| (r.data["id"].as_str().unwrap_or_default(), &r.data))
        .collect();
    let old_groups = group_findings(&prior, &config)?;
    let by_key: HashMap<_, _> = old_groups
        .iter()
        .map(|g| (g.fingerprint.as_str(), g))
        .collect();
    let mut gates = Map::new();
    let mut exclusions = Map::new();
    for gate in GATES {
        if let Some(reason) = policy["gates"][gate].get("not_applicable") {
            gates.insert(gate.into(), json!("NOT APPLICABLE"));
            exclusions.insert(gate.into(), reason.clone());
        } else {
            gates.insert(gate.into(), json!("PASS"));
        }
    }
    let mut incomplete = Vec::new();
    let mut screen = Vec::new();
    for record in &records {
        let data = &record.data;
        if data["state"] == "incomplete" {
            incomplete.push(json!({"id":data["id"],"reason":data["detail"]}));
            gates.insert(record.gate.into(), json!("NOT RUN"));
        }
        if record.check.get("first_screen").is_some() {
            let name = data["id"].as_str().context("Missing check ID")?;
            first_screen(record, previous.get(name).copied(), &mut screen)?;
        }
    }
    if gates.get("QG-02").is_some_and(|status| status == "PASS")
        && records
            .iter()
            .filter(|record| record.gate == "QG-02")
            .all(|record| record.check["type"] == "impeccable")
    {
        gates.insert("QG-02".into(), json!("NOT RUN"));
        incomplete.push(json!({
            "id":"QG-02",
            "reason":"Impeccable is advisory. Include a token or architecture check for QG-02."
        }));
    }
    let today = Local::now().date_naive();
    let mut findings = Vec::new();
    for group in group_findings(&records, &config)? {
        let origin = group.origin(by_key.get(group.fingerprint.as_str()).copied(), &previous);
        let waiver = validated.exceptions.get(group.fingerprint.as_str());
        let existing_allowed = origin == "existing" && policy["allow_existing_noncritical"] == true;
        let mut severity = SEVERITIES.len() - 1;
        for source in &group.sources {
            severity = severity.min(source.severity);
            let item = source.item;
            if item["confidence"] != "confirmed" || item["domain"] == "advisory" {
                continue;
            }
            let waived =
                item["domain"] == "project" && waiver.is_some_and(|(_, expiry)| *expiry >= today);
            if source.severity == 0 || !(waived || existing_allowed) {
                gates.insert(source.record.gate.into(), json!("FAIL"));
            }
        }
        let first = group.sources[0].item;
        findings.push(json!({
            "fingerprint":group.fingerprint, "rule":first["rule"], "location":first["location"],
            "anchor":first["anchor"], "severity":SEVERITIES[severity],
            "sources":group.sources.iter().map(Source::report).collect::<Vec<_>>(),
            "signatures":group.sources.iter().map(|s| &s.signature).collect::<Vec<_>>(),
            "origin":origin, "exception":waiver.map(|(item, _)| *item),
        }));
    }
    let decision = if gates.values().any(|status| status == "FAIL") {
        "blocked"
    } else if incomplete.is_empty() {
        "eligible_for_scoped_review"
    } else {
        "insufficient_evidence"
    };
    let mut result = json!({
        "schema":2, "project":policy["project"], "scope":policy["scope"], "decision":decision,
        "gates":gates, "exclusions":exclusions, "incomplete":incomplete, "findings":findings,
    });
    if !screen.is_empty() {
        result["first_screen"] = Value::Array(screen);
    }
    if let Some(config) = policy.get("coverage") {
        result["coverage"] = coverage::matrix(config, records.iter().map(|r| (r.check, &r.data)))?;
    }
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn completed_geometry_requires_every_declared_measurement() {
        let check = json!({"first_screen":[{"id":"save","selector":"#save"}]});
        let metrics = json!({"first_screen":[{
            "id":"save","selector":"#save","state":"full","top_px":4,"bottom_px":48,
            "distance_below_px":0,"intersection_ratio":1.0,"exposed_samples":9
        }]});
        assert!(verify_browser("page", &check, &metrics).is_ok());
        for incomplete in [json!({}), json!({"first_screen":[]}), check.clone()] {
            assert!(verify_browser("page", &check, &incomplete).is_err());
        }
        for (field, invalid) in [
            ("state", json!("unmeasured")),
            ("selector", json!("#unexpected")),
            ("top_px", json!(true)),
            ("exposed_samples", json!(10)),
            ("intersection_ratio", json!(1.01)),
        ] {
            let mut changed = metrics.clone();
            changed["first_screen"][0][field] = invalid;
            assert!(verify_browser("page", &check, &changed).is_err(), "{field}");
        }
    }

    #[test]
    fn localized_input_evidence_must_match_the_requested_steps() {
        let check =
            json!({"locale":"tr-TR","steps":[{"action":"fill_number","variant":"decimal"}]});
        let mut data = json!({"number_inputs":[{"locale":"tr-TR","variant":"decimal","method":"fill","value":"1,50"}]});
        assert!(verify_browser("page", &check, &data).is_ok());
        data["number_inputs"][0]["method"] = json!("paste");
        assert!(verify_browser("page", &check, &data).is_err());
        assert!(verify_browser("page", &check, &json!({})).is_err());
    }
}
