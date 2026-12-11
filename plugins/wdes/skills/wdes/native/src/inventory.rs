use serde::de::{self, Deserialize, Deserializer, MapAccess, SeqAccess, Visitor};
use serde::Serialize;
use serde_json::{Map, Value};
use std::collections::{BTreeMap, BTreeSet};
use std::fmt;
use std::fs;
use std::io::{self, Write};
use std::path::Path;
use std::process::Command;

// evidence.read_json rejects repeated keys anywhere in a manifest. Deserializing
// directly to serde_json::Value would silently keep the last value instead.
struct UniqueJson(Value);

impl<'de> Deserialize<'de> for UniqueJson {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        deserializer.deserialize_any(JsonVisitor).map(UniqueJson)
    }
}

struct JsonVisitor;

impl<'de> Visitor<'de> for JsonVisitor {
    type Value = Value;

    fn expecting(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("JSON with unique object keys")
    }

    fn visit_unit<E>(self) -> Result<Value, E> {
        Ok(Value::Null)
    }
    fn visit_bool<E>(self, value: bool) -> Result<Value, E> {
        Ok(value.into())
    }
    fn visit_i64<E>(self, value: i64) -> Result<Value, E> {
        Ok(value.into())
    }
    fn visit_u64<E>(self, value: u64) -> Result<Value, E> {
        Ok(value.into())
    }
    fn visit_f64<E>(self, value: f64) -> Result<Value, E> {
        Ok(value.into())
    }
    fn visit_str<E>(self, value: &str) -> Result<Value, E> {
        Ok(value.into())
    }
    fn visit_string<E>(self, value: String) -> Result<Value, E> {
        Ok(value.into())
    }
    fn visit_seq<A: SeqAccess<'de>>(self, mut seq: A) -> Result<Value, A::Error> {
        let mut values = Vec::new();
        while let Some(UniqueJson(value)) = seq.next_element()? {
            values.push(value);
        }
        Ok(Value::Array(values))
    }
    fn visit_map<A: MapAccess<'de>>(self, mut map: A) -> Result<Value, A::Error> {
        let mut values = Map::new();
        while let Some(key) = map.next_key::<String>()? {
            if values.contains_key(&key) {
                return Err(de::Error::custom(format!("Duplicate JSON key: {key}")));
            }
            values.insert(key, map.next_value::<UniqueJson>()?.0);
        }
        Ok(Value::Object(values))
    }
}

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
        Some(Value::String(text)) => Ok(text.chars().map(|c| c.to_string()).collect()),
        _ => Err(format!("{field}: expected a collection of names")),
    }
}

fn read_package(root: &Path, relative: &str) -> Result<Package, String> {
    let path = root
        .join(relative)
        .canonicalize()
        .map_err(|e| format!("{relative}: {e}"))?;
    if !path.starts_with(root) {
        return Err(format!("Path outside root: {relative}"));
    }
    let bytes = fs::read(path).map_err(|e| format!("{relative}: {e}"))?;
    let UniqueJson(value) =
        serde_json::from_slice(&bytes).map_err(|e| format!("{relative}: {e}"))?;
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
        if file.file_name().is_some_and(|name| name == "package.json")
            && !file.iter().any(|component| component == "node_modules")
        {
            inventory.packages.insert(path, read_package(&root, path)?);
        }
        let lower = path.to_lowercase();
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
