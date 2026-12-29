//! Offline receipt aggregation. A receipt is one browser record, not proof of identity.
use anyhow::{ensure, Context, Result};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    collections::{BTreeMap, HashMap, HashSet},
    fs::File,
    io::{Read, Write},
    path::{Path, PathBuf},
};
use wdes_native::util::{digest, parse_json};

#[derive(clap::Args)]
pub struct Args {
    /// JSON exports from the same blind report, in any presentation order.
    #[arg(required = true)]
    receipts: Vec<PathBuf>,
    /// Language for the HTML summary and explanatory notes.
    #[arg(long, default_value = "en", value_parser = ["en", "tr"])]
    lang: String,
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

const SLOTS: [&str; 4] = ["A", "B", "C", "D"];
// Entries iterate in display order, even when a JSON file has been reformatted.
type Mapping = BTreeMap<String, Source>;

#[derive(Serialize, Deserialize, PartialEq, Eq, Hash)]
#[serde(deny_unknown_fields)]
struct View {
    width: u16,
    height: u16,
}

#[derive(Serialize, Deserialize, PartialEq, Eq, Clone, Copy)]
enum Vote {
    A,
    B,
    C,
    D,
    #[serde(rename = "tie")]
    Tie,
    #[serde(rename = "skip")]
    Skip,
}

#[derive(Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
struct Votes {
    typography: Vote,
    character: Vote,
    clarity: Vote,
    overall: Vote,
}

#[derive(Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Receipt {
    schema: String,
    report_id: String,
    receipt_id: String,
    mapping: Mapping,
    viewports: Vec<View>,
    #[serde(skip_serializing_if = "Option::is_none")]
    first_screen: Option<bool>,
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
    fn sources(&self) -> Vec<&Source> {
        let mut sources: Vec<_> = self.mapping.values().collect();
        sources.sort_by_key(|page| page.source);
        sources
    }
    fn validate(&self) -> Result<()> {
        let count = self.mapping.len();
        ensure!(
            matches!(
                (self.schema.as_str(), count, self.first_screen),
                ("wdes.blind.v1", 2, None) | ("wdes.blind.v2", 3..=4, Some(_))
            ) && is_hex(&self.receipt_id, 32),
            "Expected a WDES blind receipt"
        );
        let s = self.sources();
        ensure!(
            self.mapping
                .keys()
                .map(String::as_str)
                .eq(SLOTS[..count].iter().copied())
                && s.iter()
                    .enumerate()
                    .all(|(i, p)| usize::from(p.source) == i + 1),
            "Inconsistent presentation order"
        );
        let mut labels = HashSet::new();
        for page in &s {
            ensure!(
                labels.insert(page.label.trim()),
                "Use distinct source labels"
            );
            ensure!(
                !page.label.trim().is_empty()
                    && page.label.chars().count() <= 64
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
        let mut contract = json!({"sources":s,"viewports":self.viewports});
        if let Some(first) = self.first_screen {
            contract["firstScreen"] = json!(first);
        }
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
    // Reject duplicate positions before deserializing into a map.
    let mut value =
        parse_json(&data).map_err(|_| anyhow::anyhow!("Expected valid JSON with unique keys"))?;
    // Legacy exports can omit the optional follow-up.
    if let Some(fields) = value.as_object_mut() {
        fields.entry("afterReveal").or_insert(Value::Null);
    }
    let receipt: Receipt = serde_json::from_value(value.clone())
        .map_err(|_| anyhow::anyhow!("Invalid blind receipt fields"))?;
    // Serde also accepts positional arrays for structs and objects for unit variants.
    ensure!(
        serde_json::to_value(&receipt)? == value,
        "Expected named fields and string votes"
    );
    receipt.validate()?;
    Ok(receipt)
}

const FIELDS: [&str; 4] = ["typography", "character", "clarity", "overall"];
#[derive(Default)]
struct Row {
    sources: [usize; 4],
    positions: [usize; 4],
    ties: usize,
    skipped: usize,
}
impl Row {
    fn add(&mut self, vote: Vote, m: &Mapping) -> Result<()> {
        let position = match vote {
            Vote::A => 0,
            Vote::B => 1,
            Vote::C => 2,
            Vote::D => 3,
            Vote::Tie => {
                self.ties += 1;
                return Ok(());
            }
            Vote::Skip => {
                self.skipped += 1;
                return Ok(());
            }
        };
        let page = m
            .get(SLOTS[position])
            .context("Vote for an unavailable design")?;
        self.sources[usize::from(page.source) - 1] += 1;
        self.positions[position] += 1;
        Ok(())
    }
    fn summary(&self, count: usize) -> Value {
        if count == 2 {
            json!({"source1":self.sources[0],"source2":self.sources[1],"ties":self.ties,
                "skipped":self.skipped,"left":self.positions[0],"right":self.positions[1]})
        } else {
            json!({"bySource":self.sources[..count],"byPosition":self.positions[..count],
                "ties":self.ties,"skipped":self.skipped})
        }
    }
}

fn tally<'a>(count: usize, pairs: impl Iterator<Item = (&'a Votes, &'a Mapping)>) -> Result<Value> {
    let mut rows: [Row; 4] = Default::default();
    let mut submitted = 0;
    for (v, m) in pairs {
        submitted += 1;
        for (row, vote) in rows
            .iter_mut()
            .zip([v.typography, v.character, v.clarity, v.overall])
        {
            row.add(vote, m)?;
        }
    }
    let mut result = json!({"receipts":submitted});
    for (name, row) in FIELDS.iter().zip(rows) {
        result[*name] = row.summary(count);
    }
    Ok(result)
}

fn summarize(paths: &[PathBuf], lang: &str) -> Result<Value> {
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
    let count = sources.len();
    let blind = tally(count, receipts.values().map(|v| (&v.blind, &v.mapping)))?;
    let after = tally(
        count,
        receipts
            .values()
            .filter_map(|v| v.after_reveal.as_ref().map(|choice| (choice, &v.mapping))),
    )?;
    let mut orders = BTreeMap::<Vec<u8>, usize>::new();
    for r in receipts.values() {
        let order = r.mapping.values().map(|page| page.source).collect();
        *orders.entry(order).or_default() += 1;
    }
    let text = |en, tr| if lang == "tr" { tr } else { en };
    let mut notes = vec![
        text("Each record represents an export. Reviewers and independence cannot be authenticated.",
            "Her kayıt bir tarayıcıdan dışa aktarıldı. Kaç farklı kişinin oy verdiği doğrulanamaz."),
        text("Overall preference is a separate choice. Ties and skips do not count as wins.",
            "Genel tercih ayrı bir oydur. Eşitlikler ve atlanan sorular hiçbir tasarımın oyuna eklenmez."),
    ];
    if orders.len() == 1 {
        notes.push(text("Only one presentation order was observed. Side preference may affect this sample.",
            "Her kayıtta tasarımlar aynı sırayla gösterildi. Sıralama tercihleri etkilemiş olabilir."));
    } else if orders
        .keys()
        .map(|order| order[0])
        .collect::<HashSet<_>>()
        .len()
        < count
    {
        notes.push(text(
            "Some designs were never shown first. Check for position effects.",
            "Bazı tasarımlar hiç ilk sırada gösterilmedi. Sıralamanın etkisini kontrol et.",
        ));
    }
    if sources
        .iter()
        .map(|page| &page.fingerprint)
        .collect::<HashSet<_>>()
        .len()
        < count
    {
        notes.push(text(
            "Some captures have identical fingerprints. Treat matching designs as a control.",
            "Bazı ekran görüntüleri aynı. Bu eşleşmeleri kontrol örneği olarak değerlendir.",
        ));
    }
    let mut result = json!({"schema":"wdes.feedback.v1","reportId":first.report_id,"sources":sources,
        "viewports":first.viewports,"duplicatesIgnored":paths.len()-receipts.len(),
        "blind":blind,"afterReveal":after,"notes":notes});
    if count == 2 {
        let left = orders.get(&[1, 2][..]).copied().unwrap_or_default();
        result["source1OnLeft"] = json!(left);
        result["source2OnLeft"] = json!(receipts.len() - left);
    } else {
        result["schema"] = json!("wdes.feedback.v2");
        result["firstScreen"] = json!(first.first_screen);
        result["presentations"] = Value::Array(
            orders
                .into_iter()
                .map(|(order, n)| json!({"order":order,"receipts":n}))
                .collect(),
        );
    }
    Ok(result)
}

pub fn run(args: Args) -> Result<()> {
    let result = summarize(&args.receipts, &args.lang)?;
    if let Some(out) = args.out {
        ensure!(
            out.extension()
                .is_some_and(|s| s.eq_ignore_ascii_case("html")),
            "Choose a new .html file"
        );
        let data = serde_json::to_string(&result)?.replace('<', "\\u003c");
        let page = include_str!("../../assets/feedback.html")
            .replace("__LANG__", &args.lang)
            .replace("__DATA__", &data);
        File::create_new(out)?.write_all(page.as_bytes())?;
    }
    println!("{}", serde_json::to_string_pretty(&result)?);
    Ok(())
}
