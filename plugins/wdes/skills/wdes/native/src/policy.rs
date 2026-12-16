use std::collections::{HashMap, HashSet};

use anyhow::{ensure, Context, Result};
use chrono::NaiveDate;
use serde_json::Value;

use crate::{coverage, util::nonempty};

pub const GATES: [&str; 7] = [
    "QG-01", "QG-02", "QG-03", "QG-04", "QG-05", "QG-06", "QG-07",
];

pub struct Policy<'a> {
    pub checks: Vec<(&'a str, &'a Value)>,
    pub exceptions: HashMap<&'a str, (&'a Value, NaiveDate)>,
}

pub fn policy_checks(policy: &Value) -> Result<Vec<(&str, &Value)>> {
    Ok(validate(policy)?.checks)
}

pub(crate) fn timeout(check: &Value) -> Result<u64> {
    check
        .get("timeout")
        .map_or(Some(45), Value::as_u64)
        .filter(|n| (1..=600).contains(n))
        .with_context(|| {
            format!(
                "{}: timeout must be an integer from 1 to 600 seconds",
                check["id"]
            )
        })
}

pub fn validate(policy: &Value) -> Result<Policy<'_>> {
    ensure!(
        nonempty(&policy["project"]) && nonempty(&policy["scope"]),
        "Policy needs a project identity and scope"
    );
    if let Some(flag) = policy.get("allow_existing_noncritical") {
        ensure!(
            flag.is_boolean(),
            "allow_existing_noncritical must be boolean"
        );
    }
    let gates = policy["gates"]
        .as_object()
        .filter(|g| g.len() == GATES.len() && GATES.iter().all(|name| g.contains_key(*name)))
        .context("Declare each of QG-01 through QG-07 exactly once")?;
    let mut checks = Vec::new();
    // Manifest and record names share a directory, including on case-insensitive filesystems.
    let mut names = HashSet::from([
        "run".to_owned(),
        "policy".to_owned(),
        "assessment".to_owned(),
    ]);
    for (gate, plan) in gates {
        let plan = plan
            .as_object()
            .with_context(|| format!("{gate}: expected an object"))?;
        if let Some(reason) = plan.get("not_applicable") {
            ensure!(
                plan.len() == 1 && nonempty(reason),
                "{gate}: supply a reason for exclusion"
            );
            continue;
        }
        let selected = plan
            .get("checks")
            .and_then(Value::as_array)
            .filter(|checks| !checks.is_empty())
            .with_context(|| format!("{gate}: declare checks or justify exclusion"))?;
        for check in selected {
            let id = check["id"].as_str().unwrap_or_default();
            ensure!(
                id.bytes().any(|c| c.is_ascii_alphanumeric())
                    && id.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-')
                    && names.insert(id.to_ascii_lowercase()),
                "{gate}: invalid, reserved or repeated check ID {id:?}"
            );
            ensure!(
                matches!(
                    check["type"].as_str(),
                    Some(
                        "command"
                            | "tokens"
                            | "architecture"
                            | "budget"
                            | "browser"
                            | "impeccable"
                            | "review"
                    )
                ) && nonempty(&check["target"]),
                "{id}: known type and explicit target required"
            );
            timeout(check)?;
            let browser = check["type"] == "browser";
            for (suffix, written) in [
                ("review", check["type"] == "review"),
                (
                    "axe",
                    browser
                        && check["axe_rules"]
                            .as_array()
                            .is_some_and(|rules| !rules.is_empty()),
                ),
                (
                    "timing",
                    browser && check.get("dom_ready_budget_ms").is_some(),
                ),
                ("screen", browser && check.get("snapshot").is_some()),
            ] {
                ensure!(
                    !written || names.insert(format!("{id}-{suffix}").to_ascii_lowercase()),
                    "{gate}: artifact {id}-{suffix}.json conflicts with a check ID"
                );
            }
            if browser {
                if let Some(targets) = check.get("first_screen") {
                    validate_targets(targets)?;
                }
            }
            checks.push((gate.as_str(), check));
        }
    }
    ensure!(
        !checks.is_empty(),
        "A scope with no checks cannot be assessed"
    );
    coverage::validate(policy.get("coverage"), &checks)?;
    Ok(Policy {
        checks,
        exceptions: exceptions(policy)?,
    })
}

fn validate_targets(config: &Value) -> Result<()> {
    let targets = config
        .as_array()
        .filter(|v| !v.is_empty())
        .context("first_screen needs at least one target")?;
    let mut ids = HashSet::new();
    for target in targets {
        ensure!(
            nonempty(&target["id"]) && nonempty(&target["selector"]),
            "First-screen targets require an id and selector"
        );
        ensure!(
            ids.insert(target["id"].as_str())
                && target.get("required").is_none_or(Value::is_boolean),
            "Duplicate first-screen id or invalid required flag"
        );
    }
    Ok(())
}

fn exceptions(policy: &Value) -> Result<HashMap<&str, (&Value, NaiveDate)>> {
    let mut waivers = HashMap::new();
    let Some(entries) = policy.get("exceptions") else {
        return Ok(waivers);
    };
    for waiver in entries.as_array().context("Exceptions must be an array")? {
        ensure!(
            ["fingerprint", "reason", "owner", "reference", "expires"]
                .iter()
                .all(|field| nonempty(&waiver[field])),
            "Exception needs exact fingerprint, approval reference, owner, reason and expiry"
        );
        let key = waiver["fingerprint"].as_str().unwrap_or_default();
        ensure!(
            key.len() == 64
                && key
                    .bytes()
                    .all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c)),
            "Exception needs a lowercase SHA-256 fingerprint"
        );
        let date = waiver["expires"].as_str().unwrap_or_default();
        // Chrono accepts unpadded fields. Only grant exceptions for ISO dates.
        let expiry = ["%Y-%m-%d", "%Y%m%d", "%G-W%V-%u", "%GW%V%u"]
            .iter()
            .find_map(|pattern| {
                NaiveDate::parse_from_str(date, pattern)
                    .ok()
                    .filter(|parsed| parsed.format(pattern).to_string() == date)
            })
            .context("Exception needs a valid ISO expiry date")?;
        ensure!(
            waivers.insert(key, (waiver, expiry)).is_none(),
            "Repeated exception fingerprint"
        );
    }
    Ok(waivers)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn demo() -> Value {
        let mut policy = json!({"project":"demo", "scope":"settings", "gates":{}});
        for gate in GATES {
            policy["gates"][gate] = json!({"not_applicable":"Other scope"});
        }
        policy["gates"]["QG-01"] =
            json!({"checks":[{"id":"size", "target":"code", "type":"budget"}]});
        policy
    }

    #[test]
    fn rejects_incomplete_plans_and_filename_collisions() {
        let mut policy = demo();
        assert_eq!(policy_checks(&policy).unwrap().len(), 1);
        for name in [
            "SIZE",
            "policy",
            "RUN",
            "assessment",
            "---",
            "../escape",
            "foo_bar",
        ] {
            policy["gates"]["QG-02"] =
                json!({"checks":[{"id":name,"type":"review","target":"code"}]});
            assert!(policy_checks(&policy).is_err(), "{name}");
        }
        for plan in [
            json!({"checks":[]}),
            json!({"not_applicable":""}),
            json!({"checks":[], "not_applicable":"why"}),
        ] {
            policy["gates"]["QG-02"] = plan;
            assert!(policy_checks(&policy).is_err());
        }
        policy["gates"]["QG-01"] = json!({"not_applicable":"Other scope"});
        policy["gates"]["QG-02"] = json!({"not_applicable":"Other scope"});
        assert!(policy_checks(&policy).is_err());
    }

    #[test]
    fn checks_exception_register_and_browser_targets() {
        let mut policy = demo();
        let waiver = json!({
            "fingerprint":"a".repeat(64), "expires":"2028-02-29", "reason":"test",
            "owner":"qa", "reference":"approval-1"
        });
        policy["exceptions"] = json!([waiver]);
        assert!(policy_checks(&policy).is_ok());
        for invalid in ["2027-02-29", "2099-1-1", "2099-01-01T00:00:00"] {
            policy["exceptions"][0]["expires"] = json!(invalid);
            assert!(policy_checks(&policy).is_err());
        }
        policy["exceptions"] = json!([waiver, waiver]);
        assert!(policy_checks(&policy).is_err());
        let target = json!({"id":"save","selector":"#save"});
        assert!(validate_targets(&json!([target])).is_ok());
        assert!(validate_targets(&json!([target, target])).is_err());
    }
}
