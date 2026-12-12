//! Offline receipt aggregation. A receipt is one browser record, not proof of identity.
use anyhow::{ensure, Context, Result};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    collections::{HashMap, HashSet},
    fs::File,
    io::{Read, Write},
    path::{Path, PathBuf},
};
use wdes_native::util::digest;

#[derive(clap::Args)]
pub struct Args {
    /// JSON exports from the same two-page blind report.
    #[arg(required = true)]
    receipts: Vec<PathBuf>,
    /// Optional new offline HTML summary. The JSON summary always goes to stdout.
    #[arg(long)]
    out: Option<PathBuf>,
}

// Field order is part of the report hash contract shared with the offline reviewer.
#[derive(Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
struct Source {
    label: String,
    source: u8,
    fingerprint: String,
}

#[derive(Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
struct Mapping {
    #[serde(rename = "A")]
    a: Source,
    #[serde(rename = "B")]
    b: Source,
}

#[derive(Serialize, Deserialize, PartialEq, Eq, Hash)]
#[serde(deny_unknown_fields)]
struct View {
    width: u16,
    height: u16,
}

#[derive(Deserialize, PartialEq, Eq, Clone, Copy)]
enum Vote {
    A,
    B,
    #[serde(rename = "tie")]
    Tie,
    #[serde(rename = "skip")]
    Skip,
}

#[derive(Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
struct Votes {
    typography: Vote,
    character: Vote,
    clarity: Vote,
    overall: Vote,
}

#[derive(Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Receipt {
    schema: String,
    report_id: String,
    receipt_id: String,
    mapping: Mapping,
    viewports: Vec<View>,
    blind: Votes,
    after_reveal: Option<Votes>,
}
fn is_hex(text: &str, n: usize) -> bool {
    text.len() == n
        && text
            .bytes()
            .all(|c| c.is_ascii_digit() || matches!(c, b'a'..=b'f'))
}
impl Receipt {
    fn sources(&self) -> [&Source; 2] {
        let m = &self.mapping;
        if m.a.source == 1 {
            [&m.a, &m.b]
        } else {
            [&m.b, &m.a]
        }
    }
    fn validate(&self) -> Result<()> {
        ensure!(
            self.schema == "wdes.blind.v1" && is_hex(&self.receipt_id, 32),
            "Expected a WDES blind receipt"
        );
        let s = self.sources();
        ensure!(
            s[0].source == 1 && s[1].source == 2,
            "Inconsistent A/B assignment"
        );
        ensure!(
            s[0].label.trim() != s[1].label.trim(),
            "Use distinct source labels"
        );
        for page in s {
            ensure!(
                (1..=64).contains(&page.label.trim().chars().count())
                    && is_hex(&page.fingerprint, 64),
                "Invalid source label or capture fingerprint"
            );
        }
        let mut sizes = HashSet::new();
        ensure!(
            (1..=8).contains(&self.viewports.len())
                && self
                    .viewports
                    .iter()
                    .all(|v| (240..=2560).contains(&v.width)
                        && (240..=2560).contains(&v.height)
                        && sizes.insert(v)),
            "Invalid viewport set"
        );
        let contract = json!({"sources":s,"viewports":self.viewports});
        ensure!(
            digest(&serde_json::to_vec(&contract)?) == self.report_id,
            "Capture or viewport data does not match report ID"
        );
        Ok(())
    }
}
fn read(path: &Path) -> Result<Receipt> {
    const MAX: u64 = 65536;
    ensure!(path.is_file(), "Expected a regular ballot file");
    let mut data = Vec::new();
    File::open(path)?.take(MAX + 1).read_to_end(&mut data)?;
    ensure!(data.len() as u64 <= MAX, "Oversized ballot");
    let receipt: Receipt = serde_json::from_slice(&data)?;
    receipt.validate()?;
    Ok(receipt)
}

const FIELDS: [&str; 4] = ["typography", "character", "clarity", "overall"];
#[derive(Default, Serialize)]
#[serde(rename_all = "camelCase")]
struct Row {
    source1: usize,
    source2: usize,
    ties: usize,
    skipped: usize,
    left: usize,
    right: usize,
}
impl Row {
    fn add(&mut self, vote: Vote, m: &Mapping) {
        let source = match vote {
            Vote::A => {
                self.left += 1;
                m.a.source
            }
            Vote::B => {
                self.right += 1;
                m.b.source
            }
            Vote::Tie => {
                self.ties += 1;
                return;
            }
            Vote::Skip => {
                self.skipped += 1;
                return;
            }
        };
        if source == 1 {
            self.source1 += 1
        } else {
            self.source2 += 1
        }
    }
}

fn tally<'a>(pairs: impl Iterator<Item = (&'a Votes, &'a Mapping)>) -> Value {
    let mut rows: [Row; 4] = Default::default();
    let mut submitted = 0;
    for (v, m) in pairs {
        submitted += 1;
        for (row, vote) in rows
            .iter_mut()
            .zip([v.typography, v.character, v.clarity, v.overall])
        {
            row.add(vote, m);
        }
    }
    let mut result = json!({"receipts":submitted});
    for (name, row) in FIELDS.iter().zip(rows) {
        result[*name] = json!(row);
    }
    result
}

fn summarize(paths: &[PathBuf]) -> Result<Value> {
    let mut receipts = HashMap::new();
    let mut report_id = None;
    for (i, path) in paths.iter().enumerate() {
        let r = read(path).with_context(|| format!("Receipt {}", i + 1))?;
        ensure!(
            report_id.get_or_insert_with(|| r.report_id.clone()) == &r.report_id,
            "Different comparison reports. Group the exports by report ID first."
        );
        if let Some(other) = receipts.get(&r.receipt_id) {
            ensure!(
                other == &r,
                "Conflicting exports of one receipt. Supply only its intended revision."
            );
        } else {
            receipts.insert(r.receipt_id.clone(), r);
        }
    }
    let first = receipts.values().next().context("No exports supplied")?;
    let sources = first.sources();
    let blind = tally(receipts.values().map(|v| (&v.blind, &v.mapping)));
    let after = tally(
        receipts
            .values()
            .filter_map(|v| v.after_reveal.as_ref().map(|choice| (choice, &v.mapping))),
    );
    let left_first = receipts
        .values()
        .filter(|v| v.mapping.a.source == 1)
        .count();
    let mut notes = vec![
        "Each record represents an export. Reviewers and independence cannot be authenticated.",
        "Overall preference is a separate choice. Ties and skips do not count as wins.",
    ];
    if left_first == 0 || left_first == receipts.len() {
        notes.push(
            "Only one presentation order was observed. Side preference may affect this sample.",
        );
    }
    if sources[0].fingerprint == sources[1].fingerprint {
        notes.push("The two captures have identical fingerprints. Treat this as a control.");
    }
    Ok(
        json!({"schema":"wdes.feedback.v1","reportId":first.report_id,"sources":sources,
        "viewports":first.viewports,"duplicatesIgnored":paths.len()-receipts.len(),
        "source1OnLeft":left_first,"source2OnLeft":receipts.len()-left_first,"blind":blind,
        "afterReveal":after,"notes":notes}),
    )
}

pub fn run(args: Args) -> Result<()> {
    let result = summarize(&args.receipts)?;
    if let Some(out) = args.out {
        ensure!(
            out.extension()
                .is_some_and(|s| s.eq_ignore_ascii_case("html")),
            "Choose a new .html file"
        );
        let data = serde_json::to_string(&result)?.replace('<', "\\u003c");
        let page = include_str!("../../assets/feedback.html").replace("__DATA__", &data);
        File::create_new(out)?.write_all(page.as_bytes())?;
    }
    println!("{}", serde_json::to_string_pretty(&result)?);
    Ok(())
}
