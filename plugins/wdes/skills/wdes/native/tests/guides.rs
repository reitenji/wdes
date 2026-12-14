use std::collections::HashSet;
use std::fs;
use std::path::Path;
use std::process::Command;

use serde_json::Value;

const COMMANDS: [&str; 16] = [
    "typeset",
    "layout",
    "colorize",
    "clarify",
    "adapt",
    "animate",
    "harden",
    "optimize",
    "polish",
    "simplify",
    "bolder",
    "quieter",
    "onboard",
    "extract",
    "delight",
    "reference",
];

fn cli(args: &[&str], expected: i32) -> String {
    let output = Command::new(env!("CARGO_BIN_EXE_wdes-native"))
        .args(args)
        .output()
        .unwrap();
    assert_eq!(output.status.code(), Some(expected), "{args:?} {output:?}");
    String::from_utf8(output.stdout)
        .unwrap()
        .replace("\r\n", "\n")
}

fn read(path: &str) -> String {
    let skill = Path::new(env!("CARGO_MANIFEST_DIR")).parent().unwrap();
    fs::read_to_string(skill.join(path))
        .unwrap()
        .replace("\r\n", "\n")
}

#[test]
fn guides_match_the_menu_and_skill_routes() {
    let menu = cli(&["guide"], 0);
    let skill = read("SKILL.md");
    assert_eq!(menu.lines().count(), COMMANDS.len());
    for name in COMMANDS {
        let path = format!("references/commands/{name}.md");
        let guide = read(&path);
        let title = guide.lines().next().unwrap().strip_prefix("# ").unwrap();
        assert!(title.split_whitespace().count() > 1, "{name}: {title}");
        assert!(
            menu.lines().any(|line| {
                line.split_once(char::is_whitespace)
                    .is_some_and(|(key, text)| key == name && text.trim() == title)
            }),
            "Missing menu entry for {name}"
        );
        let link = format!("]({path})");
        assert!(
            skill
                .lines()
                .any(|line| line.trim_start().starts_with('|') && line.contains(&link)),
            "Missing route for {name}"
        );
        assert_eq!(cli(&["guide", name], 0), guide, "{name}");
    }
}

#[test]
fn guides_cite_catalog_rules() {
    let rules: Vec<Value> = serde_json::from_str(&cli(&["rules", "list", "--json"], 0)).unwrap();
    let catalog: HashSet<_> = rules
        .iter()
        .map(|rule| rule["id"].as_str().unwrap())
        .collect();
    for name in COMMANDS {
        let guide = read(&format!("references/commands/{name}.md"));
        let ids = guide
            .split(|c: char| !c.is_ascii_alphanumeric() && c != '-')
            .filter(|word| {
                word.split_once('-').is_some_and(|(prefix, number)| {
                    prefix.starts_with(|c: char| c.is_ascii_uppercase())
                        && number.parse::<usize>().is_ok()
                })
            });
        let mut found = false;
        for id in ids {
            assert!(catalog.contains(id), "Unknown rule {id} in {name}");
            found = true;
        }
        assert!(found, "No rules cited in {name}");
    }
}

#[test]
fn unknown_guide_returns_a_usage_error() {
    cli(&["guide", "unknown-command"], 2);
}
