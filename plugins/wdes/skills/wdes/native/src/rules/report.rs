use std::collections::HashSet;

use serde_json::Value;
use wdes_native::{util::nonempty, STANDARD};

use super::Rule;

fn require_text(object: &Value, fields: &[&str], path: &str, errors: &mut Vec<String>) {
    for field in fields {
        if !nonempty(&object[field]) {
            errors.push(format!("{path}.{field}: nonempty string required"));
        }
    }
}

pub(super) fn validate(report: &Value, rules: &[Rule]) -> Vec<String> {
    if !report.is_object() {
        return vec!["report must be an object".into()];
    }
    let mut errors = Vec::new();
    require_text(
        report,
        &["scope", "environment", "baseline"],
        "report",
        &mut errors,
    );
    if report["standard_version"] != STANDARD {
        errors.push(format!("report.standard_version must equal {STANDARD}"));
    }
    let finding_fields = [
        "id",
        "rule",
        "severity",
        "origin",
        "status",
        "evidence",
        "impact",
        "recommendation",
        "verification",
    ];
    let gate_fields = ["id", "status", "evidence"];
    let ids: Vec<_> = rules.iter().map(|r| r.id.as_str()).collect();
    for (name, fields) in [
        ("findings", finding_fields.as_slice()),
        ("gates", gate_fields.as_slice()),
    ] {
        let Some(entries) = report[name].as_array() else {
            errors.push(format!("report.{name}: list required"));
            continue;
        };
        let mut seen = HashSet::new();
        for (index, entry) in entries.iter().enumerate() {
            let path = format!("report.{name}[{index}]");
            if !entry.is_object() {
                errors.push(format!("{path}: object required"));
                continue;
            }
            require_text(entry, fields, &path, &mut errors);
            if let Some(id) = entry["id"].as_str() {
                if !seen.insert(id) {
                    errors.push(format!("{path}.id: duplicate {id}"));
                }
            }
            let mut validate_choice = |field: &str, choices: &[&str]| {
                if !entry[field].as_str().is_some_and(|v| choices.contains(&v)) {
                    errors.push(format!("{path}.{field}: invalid value"));
                }
            };
            if name == "findings" {
                validate_choice("rule", &ids);
                validate_choice("severity", &["critical", "high", "medium", "low"]);
                validate_choice("origin", &["existing", "new", "unknown"]);
                validate_choice("status", &["confirmed", "suspected", "fixed", "deferred"]);
            } else {
                validate_choice(
                    "id",
                    &[
                        "QG-01", "QG-02", "QG-03", "QG-04", "QG-05", "QG-06", "QG-07",
                    ],
                );
                validate_choice("status", &["PASS", "FAIL", "NOT RUN", "NOT APPLICABLE"]);
            }
        }
    }
    if !report["limitations"]
        .as_array()
        .is_some_and(|values| values.iter().all(nonempty))
    {
        errors.push("report.limitations: list of nonempty strings required (may be empty)".into());
    }
    errors
}
