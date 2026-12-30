use std::collections::HashSet;
use std::io::{self, Write};
use std::path::PathBuf;

use clap::{Args, Subcommand};
use serde::Serialize;
use unicode_casefold::UnicodeCaseFold;
use wdes_native::{util::read_json, STANDARD};

mod report;

macro_rules! standard {
    ($name:literal) => {
        (
            $name,
            include_str!(concat!("../../references/standard/", $name)),
        )
    };
}

pub(crate) const SOURCES: &[(&str, &str)] = &[
    standard!("STANDARD.md"),
    standard!("VISUAL_DESIGN.md"),
    standard!("UX_PATTERNS.md"),
    standard!("ACCESSIBILITY.md"),
    standard!("RESPONSIVE.md"),
    standard!("ENGINEERING.md"),
    standard!("PERFORMANCE.md"),
];
const LEVELS: [&str; 5] = ["MUST", "MUST NOT", "SHOULD", "SHOULD NOT", "MAY"];

#[derive(Serialize)]
struct Rule {
    id: String,
    level: String,
    rule: String,
    verification: String,
    basis: String,
    method: String,
    meets: String,
    misses: String,
    reference: String,
}

fn valid_id(id: &str) -> bool {
    let Some((category, number)) = id.split_once('-') else {
        return false;
    };
    !category.is_empty()
        && category
            .bytes()
            .all(|c| c.is_ascii_uppercase() || c.is_ascii_digit())
        && number.len() == 3
        && number.bytes().all(|c| c.is_ascii_digit())
}

fn catalog(sources: &[(&str, &str)]) -> Result<Vec<Rule>, String> {
    let mut rules = Vec::new();
    let mut ids = HashSet::new();
    for &(name, source) in sources {
        for (index, line) in source.lines().enumerate() {
            let Some((first, _)) = line.strip_prefix('|').and_then(|row| row.split_once('|'))
            else {
                continue;
            };
            if !valid_id(first.trim()) {
                continue;
            }
            let reference = format!("{name}:{}", index + 1);
            // A backslash-escaped pipe belongs to the cell's text.
            let mut start = 1;
            let mut cells = Vec::with_capacity(8);
            for (end, _) in line.match_indices('|').skip(1) {
                if line.as_bytes()[end - 1] != b'\\' {
                    cells.push(line[start..end].trim().replace(r"\|", "|"));
                    start = end + 1;
                }
            }
            let [id, level, rule, verification, basis, method, meets, misses]: [String; 8] = cells
                .try_into()
                .map_err(|_| format!("{reference}: expected eight columns"))?;
            if !LEVELS.contains(&level.as_str())
                || !matches!(method.as_str(), "Automatic" | "Agent-assisted" | "Human")
                || meets == misses
                || [&rule, &verification, &basis, &meets, &misses]
                    .iter()
                    .any(|s| s.is_empty())
            {
                return Err(format!("{reference}: invalid rule"));
            }
            if !ids.insert(id.clone()) {
                return Err(format!("duplicate rule {id}"));
            }
            rules.push(Rule {
                id,
                level,
                rule,
                verification,
                basis,
                method,
                meets,
                misses,
                reference,
            });
        }
    }
    Ok(rules)
}

#[derive(Subcommand)]
pub enum Action {
    /// List catalog entries in standard order.
    List(Filters),
    /// Find entries containing every word in the query.
    Search {
        query: String,
        #[command(flatten)]
        filters: Filters,
    },
    /// Print one entry by ID.
    Show {
        query: String,
        #[arg(long)]
        json: bool,
    },
    /// Validate the rule tables and their unique IDs.
    Validate,
    /// Check the structure and rule IDs of a legacy narrative report.
    #[command(visible_alias = "validate-report")]
    ValidateReportShape { file: PathBuf },
}

#[derive(Args)]
pub struct Filters {
    /// Rule prefix, for example UI, A11Y or PERF.
    #[arg(long)]
    category: Option<String>,
    #[arg(long, value_parser = LEVELS)]
    level: Option<String>,
    #[arg(long)]
    json: bool,
}

fn search_text(entry: &Rule) -> String {
    [
        &entry.id,
        &entry.level,
        &entry.rule,
        &entry.verification,
        &entry.basis,
        &entry.reference,
    ]
    .map(String::as_str)
    .join(" ")
    .as_str()
    .case_fold()
    .collect()
}

fn select<'a>(rules: &'a [Rule], filters: &Filters, query: &str) -> Vec<&'a Rule> {
    let category = filters.category.as_deref().unwrap_or("").to_uppercase();
    let query: String = query.case_fold().collect();
    let words: Vec<&str> = query.split_whitespace().collect();
    rules
        .iter()
        .filter(|entry| {
            if !category.is_empty() && entry.id.split('-').next() != Some(category.as_str()) {
                return false;
            }
            if filters
                .level
                .as_ref()
                .is_some_and(|level| level != &entry.level)
            {
                return false;
            }
            if words.is_empty() {
                return true;
            }
            let text = search_text(entry);
            words.iter().all(|&word| text.contains(word))
        })
        .collect()
}

fn print_matches(matches: &[&Rule], json: bool) -> io::Result<()> {
    let mut out = io::stdout().lock();
    if json {
        serde_json::to_writer_pretty(&mut out, matches)?;
        writeln!(out)?;
    } else if matches.is_empty() {
        eprintln!("No matching rules.");
    } else {
        for entry in matches {
            writeln!(
                out,
                "{} [{}] {}\n  Verify: {}\n  Method: {}\n  Meets: {}\n  Misses: {}\n  Basis: {} ({})\n",
                entry.id, entry.level, entry.rule, entry.verification, entry.method, entry.meets, entry.misses, entry.basis, entry.reference
            )?;
        }
    }
    Ok(())
}

pub fn run(action: Action) -> Result<u8, String> {
    let rules = catalog(SOURCES)?;
    let (matches, json) = match action {
        Action::Validate => {
            println!(
                "Valid catalog: {} unique rules; core {STANDARD}.",
                rules.len()
            );
            return Ok(0);
        }
        Action::ValidateReportShape { file } => {
            let document = read_json(&file).map_err(|e| format!("{e:#}"))?;
            let errors = report::validate(&document, &rules);
            if !errors.is_empty() {
                eprintln!("{}", errors.join("\n"));
                return Ok(1);
            }
            println!(
                "Report structure and rule IDs valid. Evidence and conformance are NOT validated."
            );
            return Ok(0);
        }
        Action::Show { query, json } => {
            let key = query.to_uppercase();
            (rules.iter().filter(|entry| entry.id == key).collect(), json)
        }
        Action::List(filters) => (select(&rules, &filters, ""), filters.json),
        Action::Search { query, filters } => (select(&rules, &filters, &query), filters.json),
    };
    print_matches(&matches, json).map_err(|err| err.to_string())?;
    Ok(if matches.is_empty() { 1 } else { 0 })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_escaped_pipes_and_source_locations() {
        let doc = "# Heading\n| ID | Level | Rule | Verification | Basis | Method | Meets | Misses |\n| UI-001 | MUST | Use x \\| y | check | basis | Agent-assisted | upload retries | file discarded |";
        let rules = catalog(&[("UI.md", doc)]).unwrap();
        assert_eq!(rules.len(), 1);
        assert_eq!(rules[0].rule, "Use x | y");
        assert_eq!(rules[0].reference, "UI.md:3");
    }

    #[test]
    fn rejects_duplicate_ids_and_malformed_rows() {
        let row = "| UI-001 | MUST | rule | verify | basis | Agent-assisted | upload retries | file discarded |";
        assert!(catalog(&[("A", &row.replace("Agent-assisted", "unknown"))]).is_err());
        assert!(catalog(&[("A", &row.replace("file discarded", "upload retries"))]).is_err());
        assert_eq!(
            catalog(&[("A", row), ("B", row)]).err().as_deref(),
            Some("duplicate rule UI-001")
        );
        assert_eq!(
            catalog(&[("A", "| UI-001 | MUST | rule |")])
                .err()
                .as_deref(),
            Some("A:1: expected eight columns")
        );
        assert_eq!(
            catalog(&[("A", "| UI-001 | MUST | rule | | basis | Agent-assisted | upload retries | file discarded |")])
                .err()
                .as_deref(),
            Some("A:1: invalid rule")
        );
    }
}
