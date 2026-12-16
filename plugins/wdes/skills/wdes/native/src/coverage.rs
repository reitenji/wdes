use std::collections::{HashMap, HashSet};

use anyhow::{ensure, Context, Result};
use serde_json::{json, Map, Value};
use url::Url;

use crate::util::nonempty;

fn names<'a>(value: &'a Value, label: &str) -> Result<HashSet<&'a str>> {
    let items = value.as_array().map(Vec::as_slice).unwrap_or_default();
    let unique: HashSet<_> = items.iter().filter_map(Value::as_str).collect();
    ensure!(
        !items.is_empty() && items.len() == unique.len() && items.iter().all(nonempty),
        "{label} needs a nonempty list of unique strings"
    );
    Ok(unique)
}

pub(crate) fn viewport(value: &Value) -> Result<[u64; 2]> {
    let [width, height] = serde_json::from_value(value.clone())
        .context("coverage.viewports needs [width,height] pairs")?;
    ensure!(
        (100..=8192).contains(&width) && (100..=8192).contains(&height),
        "Invalid viewport"
    );
    Ok([width, height])
}

fn matches_route(source: &str, route: &str) -> bool {
    match Url::parse(source) {
        Ok(url) => crate::browser::is_local_server(&url) && url.path() == route,
        Err(url::ParseError::RelativeUrlWithoutBase) => {
            let file = source.strip_prefix("./").unwrap_or(source);
            route.strip_prefix('/') == Some(file)
                && !file.contains(['\\', '\0'])
                && file.split('/').all(|part| !matches!(part, "" | "." | ".."))
        }
        Err(_) => false,
    }
}

pub fn validate(config: Option<&Value>, checks: &[(&str, &Value)]) -> Result<()> {
    let Some(config) = config else {
        ensure!(
            !checks
                .iter()
                .any(|(_, c)| c.get("flow").is_some() || c.get("route").is_some()),
            "Declare a coverage matrix before assigning route or flow"
        );
        return Ok(());
    };
    ensure!(config.is_object(), "coverage must be an object");
    let routes = names(&config["routes"], "coverage.routes")?;
    ensure!(
        routes
            .iter()
            .all(|r| r.starts_with('/') && !r.starts_with("//") && !r.contains(['?', '#'])),
        "Use URL pathnames in coverage.routes"
    );
    let viewports = config["viewports"]
        .as_array()
        .filter(|v| !v.is_empty())
        .context("coverage.viewports needs unique [width,height] pairs")?;
    let mut sizes = HashSet::new();
    for size in viewports {
        ensure!(
            sizes.insert(viewport(size)?),
            "coverage.viewports needs unique [width,height] pairs"
        );
    }
    if let Some(flows) = config.get("flows") {
        for (route, flow_names) in flows.as_object().context("Declare flows on known routes")? {
            ensure!(
                routes.contains(route.as_str()),
                "Declare flows on known routes"
            );
            names(flow_names, route)?;
        }
    }
    for &(_, check) in checks {
        if check.get("route").is_none() && check.get("flow").is_none() {
            continue;
        }
        let route = check["route"].as_str().unwrap_or_default();
        let id = check["id"].as_str().unwrap_or_default();
        ensure!(
            check["type"] == "browser"
                && routes.contains(route)
                && viewports.contains(&check["viewport"])
                && check["url"]
                    .as_str()
                    .is_some_and(|url| matches_route(url, route))
                && nonempty(&check["ready"]),
            "{id}: coverage requires a matching URL path, viewport and ready selector"
        );
        if let Some(flow) = check.get("flow") {
            let steps = check["steps"]
                .as_array()
                .map(Vec::as_slice)
                .unwrap_or_default();
            ensure!(
                config["flows"][route]
                    .as_array()
                    .is_some_and(|names| names.contains(flow))
                    && steps.iter().any(|step| matches!(
                        step["action"].as_str(),
                        Some("fill" | "fill_number" | "press" | "click")
                    ))
                    && matches!(
                        steps.last().and_then(|step| step["action"].as_str()),
                        Some("expect_text" | "expect_visible" | "expect_value")
                    ),
                "{id}: declare a flow, perform an action and end with an assertion"
            );
        }
    }
    Ok(())
}

// Later entries take precedence across repeated checks for one named flow.
const PRIORITY: [&str; 4] = ["untested", "passed", "incomplete", "failed"];

fn rank(state: &Value) -> Result<usize> {
    PRIORITY
        .iter()
        .position(|&name| state == name)
        .context("Invalid flow state")
}

pub fn matrix<'a>(
    config: &Value,
    records: impl Iterator<Item = (&'a Value, &'a Value)>,
) -> Result<Value> {
    let mut cells = Vec::new();
    let mut indices = HashMap::new();
    for route in config["routes"].as_array().context("Missing routes")? {
        let path = route.as_str().context("Missing route")?;
        let flows: Map<String, Value> = config["flows"][path]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(Value::as_str)
            .map(|name| (name.to_owned(), json!("untested")))
            .collect();
        for size in config["viewports"]
            .as_array()
            .context("Missing viewports")?
        {
            indices.insert((path, viewport(size)?), cells.len());
            cells.push(json!({"route": route, "viewport":size, "opened":false, "checks":[], "flows":flows}));
        }
    }
    for (check, record) in records {
        let Some(route) = check["route"].as_str() else {
            continue;
        };
        let index = indices
            .get(&(route, viewport(&check["viewport"])?))
            .context("Unknown coverage cell")?;
        let cell = &mut cells[*index];
        let data = &record["measurements"];
        let opened = data["opened_path"] == route;
        if opened {
            cell["opened"] = json!(true);
        }
        cell["checks"]
            .as_array_mut()
            .unwrap()
            .push(record["id"].clone());
        if let Some(flow) = check["flow"].as_str() {
            let state = if opened && data.get("flow_state").is_some() {
                rank(&data["flow_state"])?
            } else {
                2
            };
            let previous = rank(&cell["flows"][flow])?;
            cell["flows"][flow] = json!(PRIORITY[state.max(previous)]);
        }
    }
    let mut counts = [0; 4];
    let mut opened = 0;
    for cell in &mut cells {
        let flows = cell["flows"].as_object().unwrap();
        let mut seen = [false; 4];
        for state in flows.values() {
            let index = rank(state)?;
            counts[index] += 1;
            seen[index] = true;
        }
        let status = if cell["opened"] != true {
            "unopened"
        } else {
            opened += 1;
            match seen {
                [_, false, false, false] => "opened_only",
                [false, true, false, false] => "verified",
                [_, _, _, true] => "failed",
                _ => "partial",
            }
        };
        cell["status"] = json!(status);
    }
    let flow_counts: Map<String, Value> = PRIORITY
        .into_iter()
        .zip(counts)
        .map(|(name, value)| (name.to_owned(), json!(value)))
        .collect();
    Ok(json!({"expected":cells.len(), "opened":opened, "flow_counts":flow_counts, "cells":cells}))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn flow_needs_interaction_then_assertion_on_declared_route() {
        let config = json!({"routes":["/a"],"viewports":[[320,600]],"flows":{"/a":["edit"]}});
        let mut check = json!({"id":"page","type":"browser","route":"/a","url":"http://[::1]:4000/a?test#x",
            "ready":"main","viewport":[320,600],"flow":"edit"});
        for steps in [
            json!([]),
            json!([{"action":"expect_value"}]),
            json!([{"action":"expect_text"},{"action":"click"}]),
        ] {
            check["steps"] = steps;
            assert!(validate(Some(&config), &[("QG-05", &check)]).is_err());
        }
        check["steps"] = json!([{"action":"fill_number"}, {"action":"expect_text"}]);
        assert!(validate(Some(&config), &[("QG-05", &check)]).is_ok());
        check["url"] = json!("http://localhost/b");
        assert!(validate(Some(&config), &[("QG-05", &check)]).is_err());
    }

    #[test]
    fn failed_flows_win_over_retries_and_unopened_cells_count() {
        let config = json!({"routes":["/a","/b"],"viewports":[[320,600],[1440,900]],"flows":{"/a":["edit"]}});
        let check = json!({"route":"/a","viewport":[320,600],"flow":"edit"});
        let failed = json!({"id":"one","measurements":{"opened_path":"/a","flow_state":"failed"}});
        let passed = json!({"id":"two","measurements":{"opened_path":"/a","flow_state":"passed"}});
        let result = matrix(&config, [(&check, &failed), (&check, &passed)].into_iter()).unwrap();
        assert_eq!(result["expected"], 4);
        assert_eq!(result["opened"], 1);
        assert_eq!(
            result["flow_counts"],
            json!({"failed":1,"passed":0,"incomplete":0,"untested":1})
        );
        assert_eq!(result["cells"][0]["status"], "failed");
        assert_eq!(result["cells"][1]["status"], "unopened");
    }
}
