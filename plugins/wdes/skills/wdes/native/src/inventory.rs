use serde::Serialize;
use serde_json::{Map, Value};
use std::collections::{BTreeMap, BTreeSet};
use std::io::{self, Write};
use std::path::Path;
use std::process::Command;
use wdes_native::util::{inside, read_json};

#[derive(Serialize)]
struct Package {
    dependencies: BTreeSet<String>,
    scripts: Vec<String>,
}

fn names(manifest: &Map<String, Value>, field: &str) -> Result<Vec<String>, String> {
    match manifest.get(field) {
        None => Ok(Vec::new()),
        Some(Value::Object(entries)) => Ok(entries.keys().cloned().collect()),
        Some(Value::Array(entries)) => entries
            .iter()
            .map(|entry| {
                entry
                    .as_str()
                    .map(str::to_owned)
                    .ok_or_else(|| format!("{field}: expected a name"))
            })
            .collect(),
        _ => Err(format!("{field}: expected a collection of names")),
    }
}

fn read_package(root: &Path, relative: &str) -> Result<Package, String> {
    let value = inside(root, relative)
        .and_then(|p| read_json(&p))
        .map_err(|e| format!("{e:#}"))?;
    let manifest = value
        .as_object()
        .ok_or_else(|| format!("{relative}: expected a JSON object"))?;
    let mut dependencies: BTreeSet<_> = names(manifest, "dependencies")?.into_iter().collect();
    dependencies.extend(names(manifest, "devDependencies")?);
    let mut scripts = names(manifest, "scripts")?;
    scripts.sort();
    Ok(Package {
        dependencies,
        scripts,
    })
}

const CATEGORIES: [(&str, &[&str]); 5] = [
    ("tokens", &["token", "theme"]),
    ("components", &["/ui/", "components/"]),
    ("routing", &["routes/", "router", "/page."]),
    ("instructions", &["agents.md", "project_profile.md"]),
    ("tests", &[".test.", ".spec.", "/tests/", "e2e/"]),
];

#[derive(Serialize)]
struct Inventory<'a> {
    packages: BTreeMap<&'a str, Package>,
    #[serde(serialize_with = "serialize_candidates")]
    candidates: [Vec<&'a str>; CATEGORIES.len()],
}

fn serialize_candidates<S: serde::Serializer>(
    candidates: &[Vec<&str>; CATEGORIES.len()],
    serializer: S,
) -> Result<S::Ok, S::Error> {
    serializer.collect_map(CATEGORIES.iter().map(|(name, _)| name).zip(candidates))
}

pub fn run(project: &Path) -> Result<(), String> {
    let root = project.canonicalize().map_err(|e| e.to_string())?;
    let listing = Command::new("git")
        .args(["ls-files", "-co", "--exclude-standard", "-z"])
        .current_dir(&root)
        .output()
        .map_err(|e| e.to_string())?;
    if !listing.status.success() {
        return Err("Inventory needs a Git checkout".into());
    }
    let listing = std::str::from_utf8(&listing.stdout).map_err(|e| e.to_string())?;
    let paths: BTreeSet<_> = listing.split('\0').filter(|p| !p.is_empty()).collect();
    let mut inventory = Inventory {
        packages: BTreeMap::new(),
        candidates: Default::default(),
    };
    for path in paths {
        let file = Path::new(path);
        if file.iter().any(|component| component == "node_modules") {
            continue;
        }
        if file.file_name().is_some_and(|name| name == "package.json") {
            inventory.packages.insert(path, read_package(&root, path)?);
        }
        // Match directory boundaries at the project root as well as in subdirectories.
        let lower = format!("/{}", path.to_lowercase());
        for ((_, terms), entries) in CATEGORIES.iter().zip(&mut inventory.candidates) {
            if entries.len() < 60 && terms.iter().any(|&term| lower.contains(term)) {
                entries.push(path);
            }
        }
    }
    let mut stdout = io::stdout().lock();
    serde_json::to_writer_pretty(&mut stdout, &inventory).map_err(|e| e.to_string())?;
    writeln!(stdout).map_err(|e| e.to_string())
}
