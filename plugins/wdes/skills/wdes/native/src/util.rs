use std::fmt;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

use anyhow::{ensure, Context, Result};
use serde::de::{self, Deserialize, Deserializer, MapAccess, SeqAccess, Visitor};
use serde_json::{Map, Value};
use sha2::{Digest, Sha256};

pub fn digest(bytes: &[u8]) -> String {
    format!("{:x}", Sha256::digest(bytes))
}

// Schema 2 hashes compact, UTF-8 JSON with sorted keys and decimal exponents
// such as 1e-05. Preserve the input order for execution, sort only for signing.
fn encode_canonical(value: &Value, out: &mut String) {
    match value {
        Value::Object(map) => {
            let mut keys: Vec<_> = map.keys().collect();
            keys.sort_unstable();
            out.push('{');
            for (index, key) in keys.into_iter().enumerate() {
                if index > 0 {
                    out.push(',');
                }
                out.push_str(&serde_json::to_string(key).unwrap());
                out.push(':');
                encode_canonical(&map[key], out);
            }
            out.push('}');
        }
        Value::Array(items) => {
            out.push('[');
            for (index, item) in items.iter().enumerate() {
                if index > 0 {
                    out.push(',');
                }
                encode_canonical(item, out);
            }
            out.push(']');
        }
        Value::Number(number) if number.is_f64() => {
            let float = number.as_f64().unwrap();
            let magnitude = float.abs();
            if magnitude != 0.0 && !(1e-4..1e16).contains(&magnitude) {
                let scientific = format!("{float:e}");
                let (mantissa, exponent) = scientific.split_once('e').unwrap();
                let exp: i32 = exponent.parse().unwrap();
                out.push_str(&format!("{mantissa}e{exp:+03}"));
            } else {
                out.push_str(&format!("{float:?}"));
            }
        }
        _ => out.push_str(&value.to_string()),
    }
}

pub fn canonical(value: &Value) -> String {
    let mut encoded = String::new();
    encode_canonical(value, &mut encoded);
    digest(encoded.as_bytes())
}

pub fn nonempty(value: &Value) -> bool {
    value.as_str().is_some_and(|s| !s.trim().is_empty())
}

pub fn inside(root: &Path, relative: &str) -> Result<PathBuf> {
    ensure!(
        !relative.is_empty() && Path::new(relative).is_relative(),
        "Expected a relative path: {relative}"
    );
    let base = root.canonicalize()?;
    let path = base
        .join(relative)
        .canonicalize()
        .with_context(|| format!("Cannot resolve {relative}"))?;
    ensure!(path.starts_with(&base), "Path outside root: {relative}");
    Ok(path)
}

pub fn read_json(path: &Path) -> Result<Value> {
    let bytes = fs::read(path).with_context(|| format!("Cannot read {}", path.display()))?;
    parse_json(&bytes).with_context(|| format!("Invalid JSON in {}", path.display()))
}

pub fn parse_json(bytes: &[u8]) -> Result<Value> {
    Ok(serde_json::from_slice::<UniqueJson>(bytes)?.0)
}

pub fn write_json(path: &Path, value: &Value) -> Result<()> {
    let mut file =
        fs::File::create_new(path).with_context(|| format!("Cannot create {}", path.display()))?;
    let mut bytes = serde_json::to_vec_pretty(value)?;
    bytes.push(b'\n');
    file.write_all(&bytes)?;
    Ok(())
}

// Policy and evidence objects require unique keys at every nesting depth. Reading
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
