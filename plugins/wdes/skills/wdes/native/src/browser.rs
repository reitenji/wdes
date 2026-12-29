use std::{env, fs, io::BufReader, path::Path};

use anyhow::{bail, ensure, Context as _, Result};
use serde::Deserialize;
use serde_json::{json, Value};
use url::Url;

use crate::coverage::viewport;
use crate::engines::{execute, Context};
use crate::util::{digest, inside, nonempty, read_json, write_json};

const BRIDGE: &str = concat!(
    include_str!("../../scripts/exposure.cjs"),
    include_str!("../../scripts/browser.cjs")
);
const AXE_SHA: &str = "fb83a4378d978ecb7d2dae48a3a3778a84c971ac692f3afd45d714fba89c0f0d";

pub(crate) fn is_local_server(url: &Url) -> bool {
    matches!(url.scheme(), "http" | "https")
        && matches!(url.host_str(), Some("localhost" | "127.0.0.1" | "[::1]"))
}

pub(crate) fn page_url(root: &Path, source: &str) -> Result<Url> {
    match Url::parse(source) {
        Ok(url) if is_local_server(&url) => Ok(url),
        Err(url::ParseError::RelativeUrlWithoutBase) => {
            let file = inside(root, source)?;
            ensure!(file.is_file(), "Missing page fixture");
            Url::from_file_path(file).map_err(|_| anyhow::anyhow!("Invalid page fixture path"))
        }
        _ => bail!("Use a project file or local development server"),
    }
}

pub fn local_url(root: &Path, source: &str) -> Result<Url> {
    let url = page_url(root, source)?;
    ensure!(
        url.username().is_empty() && url.password().is_none(),
        "Use a local URL without credentials"
    );
    Ok(url)
}

fn optional_array<'a>(check: &'a Value, key: &str) -> Result<&'a [Value]> {
    match check.get(key) {
        None => Ok(&[]),
        Some(Value::Array(items)) => Ok(items),
        _ => bail!("{key} must be an array"),
    }
}

fn validate_number(step: &Value) -> Result<()> {
    let value = step["value"].as_str().unwrap_or_default();
    let unsigned = value.strip_prefix('-').unwrap_or(value);
    let (integer, fraction) = unsigned.split_once('.').unwrap_or((unsigned, ""));
    let digits = |s: &str| !s.is_empty() && s.bytes().all(|c| c.is_ascii_digit());
    ensure!(
        value.len() <= 80
            && digits(integer)
            && (integer == "0" || !integer.starts_with('0'))
            && (!unsigned.contains('.') || (digits(fraction) && fraction.len() <= 20)),
        "fill_number needs a canonical decimal string, up to 20 fraction digits"
    );
    ensure!(
        matches!(
            step["variant"].as_str(),
            Some("plain" | "grouped" | "padded" | "invalid")
        ) || (step["variant"] == "decimal" && !fraction.is_empty()),
        "Unknown number variant or missing fraction in decimal case"
    );
    if let Some(method) = step.get("method") {
        ensure!(
            method == "fill" || method == "paste",
            "Number input method must be fill or paste"
        );
    }
    Ok(())
}

fn validate(check: &Value) -> Result<()> {
    viewport(&check["viewport"])?;
    if let Some(theme) = check.get("theme") {
        ensure!(theme == "light" || theme == "dark", "Invalid theme");
    }
    if let Some(reflow) = check.get("reflow") {
        ensure!(reflow.is_boolean(), "reflow requires a boolean");
    }
    let rules = optional_array(check, "axe_rules")?;
    let controls = optional_array(check, "named_controls")?;
    ensure!(rules.iter().all(nonempty), "Invalid axe rules");
    ensure!(
        controls.iter().all(nonempty),
        "named_controls requires selectors"
    );
    let steps = optional_array(check, "steps")?;
    for step in steps {
        ensure!(nonempty(&step["selector"]), "Browser steps need a selector");
        match step["action"].as_str() {
            Some("click") => (),
            Some("press") => ensure!(nonempty(&step["key"]), "Missing key"),
            Some("fill") => ensure!(step["value"].is_string(), "Missing input value"),
            Some("fill_number") => validate_number(step)?,
            Some("expect_text" | "expect_value" | "expect_visible") => {
                ensure!(
                    step["action"] == "expect_visible" || step["value"].is_string(),
                    "Missing expected value"
                );
            }
            _ => bail!("Unknown browser action"),
        }
    }
    ensure!(
        steps.last().is_none_or(|step| step["action"]
            .as_str()
            .is_some_and(|a| a.starts_with("expect_"))),
        "Browser flows must end with an explicit outcome assertion"
    );
    if let Some(budget) = check.get("dom_ready_budget_ms") {
        ensure!(
            budget.as_u64().is_some_and(|n| n > 0),
            "Use a positive millisecond budget"
        );
        ensure!(
            steps.is_empty(),
            "Navigation timing needs its own initial-state check"
        );
    }
    if let Some(snapshot) = check.get("snapshot") {
        ensure!(
            snapshot.is_object()
                && (snapshot["capture"] == true || nonempty(&snapshot["baseline"])),
            "Select snapshot capture or supply a baseline"
        );
    }
    ensure!(
        !steps.is_empty()
            || check["reflow"] == true
            || !rules.is_empty()
            || !controls.is_empty()
            || check.get("first_screen").is_some()
            || check.get("snapshot").is_some()
            || check.get("dom_ready_budget_ms").is_some(),
        "Select browser assertions"
    );
    Ok(())
}

#[derive(Deserialize)]
struct AssertionFailure {
    action: String,
    selector: String,
    message: String,
}

#[derive(Deserialize)]
struct Observations {
    version: String,
    measurements: Value,
    failures: Vec<AssertionFailure>,
    step_gap: Option<String>,
    gaps: Vec<String>,
    widths: Option<[u64; 2]>,
    unnamed: Vec<String>,
    axe: Option<Value>,
    samples: Option<[f64; 5]>,
}

fn finding(
    check: &Value,
    rule: Option<&str>,
    native: &str,
    message: &str,
    anchor: &str,
    severity: &str,
    domain: &str,
) -> Value {
    json!({
        "rule": rule, "native": native, "location": check["target"], "anchor": anchor,
        "message": message, "severity": severity, "confidence": "confirmed", "domain": domain
    })
}

// Schema 2 fingerprints include the JSON spelling of each selector. Chromium
// used ASCII escapes, while axe targets kept UTF-8 and comma-space separators.
fn control_anchor(selector: &str) -> String {
    let mut result = String::new();
    for unit in json!([selector]).to_string().encode_utf16() {
        if unit < 127 {
            result.push(unit as u8 as char);
        } else {
            result.push_str(&format!("\\u{unit:04x}"));
        }
    }
    result
}

fn axe_anchor(target: &Value) -> Result<String> {
    match target {
        Value::String(_) => Ok(target.to_string()),
        Value::Array(items) => {
            let parts = items.iter().map(axe_anchor).collect::<Result<Vec<_>>>()?;
            Ok(format!("[{}]", parts.join(", ")))
        }
        _ => bail!("Missing or invalid axe selector"),
    }
}

fn flow_findings(check: &Value, data: &mut Observations) -> Result<Vec<Value>> {
    let mut found = Vec::new();
    let measurements = &mut data.measurements;
    if let Some(route) = check.get("route") {
        if measurements["opened_path"] != *route {
            data.gaps.push("Expected route did not open".into());
        }
    }
    let [width, height] = viewport(&check["viewport"])?;
    for (i, target) in optional_array(check, "first_screen")?.iter().enumerate() {
        let row = &measurements["first_screen"][i];
        let state = row["state"]
            .as_str()
            .context("Missing first-screen state")?;
        let id = target["id"]
            .as_str()
            .context("Missing first-screen target")?;
        if state == "unmeasured" {
            data.gaps.push(format!(
                "First-screen {id}: selector matched {} elements",
                row["matches"]
            ));
        } else if state != "full" {
            let (severity, domain) = if target["required"] == true {
                ("medium", "project")
            } else {
                ("low", "advisory")
            };
            let message = format!(
                "{id}: {state} in the initial viewport (top {} CSS px)",
                row["top_px"]
            );
            found.push(finding(
                check,
                None,
                "first-screen-visibility",
                &message,
                &format!("{id}@{width}x{height}"),
                severity,
                domain,
            ));
        }
    }
    if check.get("flow").is_some() {
        let state = if !data.failures.is_empty() {
            "failed"
        } else if data.step_gap.is_some() {
            "incomplete"
        } else {
            "passed"
        };
        measurements["flow_state"] = json!(state);
    }
    data.gaps.extend(data.step_gap.take());
    for failure in &data.failures {
        let (rule, native) = if failure.action == "expect_visible" {
            ("ENG-008", "state-visibility")
        } else {
            ("ENG-005", "flow-assertion")
        };
        found.push(finding(
            check,
            Some(rule),
            native,
            &failure.message,
            &failure.selector,
            "high",
            "product",
        ));
    }
    if check["reflow"] == true {
        let [client, scroll] = data.widths.context("Missing reflow measurements")?;
        if scroll > client.saturating_add(1) {
            found.push(finding(
                check,
                Some("RWD-003"),
                "page-overflow",
                &format!("Document {scroll}px at {client}px"),
                &format!("{width}px"),
                "high",
                "product",
            ));
        }
    }
    for selector in &data.unnamed {
        found.push(finding(
            check,
            Some("A11Y-002"),
            "chromium-accessible-name",
            "Control has no exposed accessible name",
            &control_anchor(selector),
            "high",
            "product",
        ));
    }
    Ok(found)
}

fn axe_findings(
    check: &Value,
    result: &Value,
    ctx: &mut Context<'_>,
    found: &mut Vec<Value>,
) -> Result<()> {
    write_json(&ctx.bundle.join(format!("{}-axe.json", ctx.id)), result)?;
    for violation in result["violations"]
        .as_array()
        .context("Missing axe results")?
    {
        let native = violation["id"].as_str().context("Missing axe rule")?;
        let rule = match native {
            "button-name" | "link-name" => Some("A11Y-002"),
            "color-contrast" => Some("A11Y-003"),
            "image-alt" => Some("A11Y-011"),
            "label" => Some("A11Y-012"),
            "html-has-lang" | "document-title" => Some("A11Y-020"),
            _ => None,
        };
        for node in violation["nodes"].as_array().context("Missing axe nodes")? {
            let message = node["failureSummary"]
                .as_str()
                .filter(|m| !m.is_empty())
                .or_else(|| violation["help"].as_str())
                .context("Missing axe finding detail")?;
            found.push(finding(
                check,
                rule,
                native,
                message,
                &axe_anchor(&node["target"])?,
                "high",
                "product",
            ));
        }
    }
    for item in result["incomplete"]
        .as_array()
        .context("Missing axe coverage")?
    {
        let id = item["id"].as_str().context("Missing axe rule")?;
        ctx.gaps.push(format!("axe requires manual review: {id}"));
    }
    Ok(())
}

fn timing(
    check: &Value,
    ctx: &Context<'_>,
    samples: [f64; 5],
    budget: u64,
    found: &mut Vec<Value>,
) -> Result<()> {
    ensure!(
        samples.iter().all(|&t| t > 0.),
        "Browser navigation timing unavailable"
    );
    let mut sorted = samples;
    sorted.sort_by(f64::total_cmp);
    let median = sorted[2];
    let record = json!({
        "metric": "DOMContentLoaded", "warm_cache": true, "viewport": check["viewport"],
        "theme": check["theme"].as_str().unwrap_or("light"), "throttling": "none",
        "samples_ms": samples, "median_ms": median, "budget_ms": budget,
    });
    write_json(&ctx.bundle.join(format!("{}-timing.json", ctx.id)), &record)?;
    if median > budget as f64 {
        found.push(finding(
            check,
            Some("PERF-002"),
            "dom-ready-budget",
            &format!("Median DOMContentLoaded {median:.1}ms exceeds {budget}ms"),
            "",
            "high",
            "project",
        ));
    }
    Ok(())
}

// Compare rendered RGB values independent of the encoder, palette and alpha channel.
fn rgb(path: &Path) -> Result<(u32, u32, Vec<u8>)> {
    let mut decoder = png::Decoder::new(BufReader::new(fs::File::open(path)?));
    decoder.set_transformations(png::Transformations::normalize_to_color8());
    let mut reader = decoder.read_info()?;
    let size = reader
        .output_buffer_size()
        .filter(|&n| n <= 256 * 1024 * 1024)
        .context("Screenshot exceeds the decoded image limit")?;
    let mut bytes = vec![0; size];
    let frame = reader.next_frame(&mut bytes)?;
    bytes.truncate(frame.buffer_size());
    if frame.color_type != png::ColorType::Rgb {
        let channels = frame.color_type.samples();
        let mut rgb = Vec::with_capacity(bytes.len() / channels * 3);
        for pixel in bytes.chunks_exact(channels) {
            if channels <= 2 {
                rgb.extend_from_slice(&[pixel[0]; 3]);
            } else {
                rgb.extend_from_slice(&pixel[..3]);
            }
        }
        bytes = rgb;
    }
    Ok((frame.width, frame.height, bytes))
}

fn snapshot(
    check: &Value,
    root: &Path,
    ctx: &mut Context<'_>,
    png: &Path,
    version: &str,
    found: &mut Vec<Value>,
) -> Result<()> {
    ensure!(png.is_file(), "Missing screenshot");
    let meta = json!({
        "viewport": check["viewport"], "theme": check["theme"].as_str().unwrap_or("light"),
        "version": version, "locale": check["locale"].as_str().unwrap_or("en-US"), "target": check["target"]
    });
    write_json(&png.with_extension("json"), &meta)?;
    let Some(file) = check["snapshot"]["baseline"].as_str() else {
        ctx.gaps
            .push("Screenshot captured; no approved screenshot baseline".into());
        return Ok(());
    };
    let metadata = Path::new(file).with_extension("json");
    let metadata = inside(
        root,
        metadata
            .to_str()
            .context("Invalid snapshot metadata path")?,
    )?;
    if read_json(&metadata)? != meta {
        ctx.gaps
            .push("Snapshot environment differs from approved baseline".into());
    } else if rgb(&inside(root, file)?)? != rgb(png)? {
        let [width, height] = viewport(&check["viewport"])?;
        found.push(finding(
            check,
            Some("RWD-001"),
            "visual-change",
            "Rendered pixels differ from approved snapshot",
            &format!("[{width}, {height}]"),
            "medium",
            "project",
        ));
    }
    Ok(())
}

pub fn browser_check(
    check: &Value,
    root: &Path,
    ctx: &mut Context<'_>,
) -> Result<(String, String, Vec<Value>)> {
    validate(check)?;
    let url = page_url(root, check["url"].as_str().context("Missing browser URL")?)?;
    let mut tool = "Playwright Chromium".to_owned();
    let mut axe = None;
    if !optional_array(check, "axe_rules")?.is_empty() {
        let path = env::var_os("WDES_AXE_JS")
            .map(Into::into)
            .unwrap_or_else(|| root.join("node_modules/axe-core/axe.min.js"));
        let source = fs::read_to_string(path).context("axe-core 4.11.4 is required")?;
        ensure!(
            digest(source.as_bytes()) == AXE_SHA,
            "axe-core 4.11.4 SHA-256 mismatch"
        );
        axe = Some(source);
        tool.push_str(" / axe-core");
    }
    let screenshot = check
        .get("snapshot")
        .map(|_| ctx.bundle.join(format!("{}-screen.png", ctx.id)));
    let request = serde_json::to_vec(&json!({
        "check": check, "url": url.as_str(), "axe": axe, "screenshot": serde_json::to_value(&screenshot)?
    }))?;
    let argv = ["node".to_owned(), "-e".to_owned(), BRIDGE.to_owned()];
    let (code, path) = execute(&argv, root, ctx, "browser", Some(&request))?;
    ensure!(
        code == 0,
        "Browser execution failed ({code}); see browser stderr"
    );
    let mut data: Observations = serde_json::from_value(read_json(&path)?)?;
    let mut found = flow_findings(check, &mut data)?;
    ctx.gaps.extend(data.gaps);
    if axe.is_some() {
        data.version.push_str("/axe-4.11.4");
        axe_findings(
            check,
            data.axe.as_ref().context("Missing axe report")?,
            ctx,
            &mut found,
        )?;
    }
    if let Some(budget) = check["dom_ready_budget_ms"].as_u64() {
        timing(
            check,
            ctx,
            data.samples.context("Missing timing samples")?,
            budget,
            &mut found,
        )?;
    }
    if let Some(png) = screenshot {
        snapshot(check, root, ctx, &png, &data.version, &mut found)?;
    }
    ctx.measurements = Some(data.measurements);
    Ok((tool, data.version, found))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_assertion_before_an_action_cannot_verify_its_outcome() {
        let visible = json!({"action":"expect_visible","selector":"#save"});
        let click = json!({"action":"click","selector":"#save"});
        let mut check = json!({"viewport":[320,600],"steps":[visible,click]});
        assert!(validate(&check).is_err());
        check["steps"] = json!([visible, click, visible]);
        assert!(validate(&check).is_ok());
        check["steps"] = json!([visible]);
        assert!(validate(&check).is_ok());
    }

    #[test]
    fn browser_anchors_keep_schema_two_format() {
        assert_eq!(control_anchor("#ü"), r##"["#\u00fc"]"##);
        let target = json!(["#host", ["#ü", "button"]]);
        assert_eq!(
            axe_anchor(&target).unwrap(),
            r##"["#host", ["#ü", "button"]]"##
        );
        assert_eq!(
            control_anchor("#save"),
            axe_anchor(&json!(["#save"])).unwrap()
        );
    }
}
