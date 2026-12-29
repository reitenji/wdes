//! Offline product guidance. A Studio recipe is data, never user-supplied CSS.
use anyhow::{ensure, Context, Result};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    collections::BTreeMap,
    fs,
    path::{Path, PathBuf},
};

const CATALOG: &str = include_str!("../../references/studio/products.json");
const PAGE: &str = include_str!("../../assets/studio.html");
const DIRECTIONS: [&str; 3] = ["signature", "focus", "story"];

#[derive(clap::Args)]
pub struct Args {
    /// Find a reference by product or task. The brief stays out of the export.
    #[arg(default_value = "")]
    brief: String,
    /// Use a specific product ID from --list.
    #[arg(long)]
    profile: Option<String>,
    /// Print the available products and stop.
    #[arg(long, conflicts_with_all=["out","profile"])]
    list: bool,
    /// Language of the product notes and interactive view.
    #[arg(long,default_value="en",value_parser=["en","tr"])]
    lang: String,
    /// Choose the initial composition.
    #[arg(long,default_value="signature",value_parser=["signature","focus","story"])]
    direction: String,
    /// Choose spacing for this project.
    #[arg(long,default_value="auto",value_parser=["auto","compact","balanced","open"])]
    density: String,
    /// Use this six-digit color for brand marks and filled actions.
    #[arg(long)]
    accent: Option<String>,
    /// Write a new folder with the offline studio, design notes, CSS and JSON.
    #[arg(long)]
    out: Option<PathBuf>,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Product {
    id: String,
    identity: String,
    keywords: Vec<String>,
    accent: String,
    paper: String,
    ink: String,
    tr: Notes,
    en: Notes,
}
#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Notes {
    name: String,
    task: String,
    // Changing research prompts must not invalidate saved wdes.studio.v1 recipes.
    #[serde(skip_serializing)]
    research: Research,
    composition: String,
    #[serde(skip_serializing)]
    focus: String,
    #[serde(skip_serializing)]
    story: String,
    signature: String,
    #[serde(rename = "type")]
    typography: String,
    avoid: String,
    test: String,
}
#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Research {
    style: String,
    screen: String,
    flow: String,
}
impl Product {
    fn notes(&self, lang: &str) -> &Notes {
        if lang == "tr" {
            &self.tr
        } else {
            &self.en
        }
    }
}
fn catalog() -> Result<Vec<Product>> {
    Ok(serde_json::from_str(CATALOG)?)
}
fn normalized(text: &str) -> String {
    let mut s = String::new();
    for c in text.chars().flat_map(char::to_lowercase) {
        let c = match c {
            'ı' => 'i',
            'ö' => 'o',
            'ü' => 'u',
            'ç' => 'c',
            'ş' => 's',
            'ğ' => 'g',
            '\u{307}' => continue,
            _ => c,
        };
        if c.is_alphanumeric() {
            s.push(c)
        } else if !s.ends_with(' ') {
            s.push(' ')
        }
    }
    s.trim().to_owned()
}
// Prefer complete, specific phrases. A phrase and its component words can
// contribute at most once for a given span. Repetition does not gain weight.
fn matches(text: &str, product: &Product) -> Vec<String> {
    let mut terms = product
        .keywords
        .iter()
        .map(|s| normalized(s))
        .collect::<Vec<_>>();
    terms.sort_by_key(|v| std::cmp::Reverse(v.split_whitespace().count()));
    let mut remaining = format!(" {text} ");
    let mut found = vec![];
    for term in terms {
        let needle = format!(" {term} ");
        if !term.is_empty() && remaining.contains(&needle) {
            while remaining.contains(&needle) {
                remaining = remaining.replace(&needle, "  ");
            }
            if !found.contains(&term) {
                found.push(term)
            }
        }
    }
    found
}
fn ranked(products: &[Product], brief: &str) -> Vec<(&'static str, usize, usize, Vec<String>)> {
    let key = normalized(brief);
    let mut scores = vec![];
    for (i, p) in products.iter().enumerate() {
        let words = matches(&key, p);
        let weight: usize = words
            .iter()
            .map(|w| w.split_whitespace().count().pow(2))
            .sum();
        if weight > 0 {
            scores.push(("matched", i, weight, words))
        }
    }
    scores.sort_by_key(|v| std::cmp::Reverse(v.2));
    scores
}
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Recipe {
    profile: String,
    direction: String,
    density: String,
    accent: String,
    lang: String,
}
fn rgb(hex: &str) -> Result<[u8; 3]> {
    ensure!(
        hex.starts_with('#') && hex.len() == 7 && hex[1..].bytes().all(|b| b.is_ascii_hexdigit()),
        "Expected #RRGGBB"
    );
    Ok([
        u8::from_str_radix(&hex[1..3], 16)?,
        u8::from_str_radix(&hex[3..5], 16)?,
        u8::from_str_radix(&hex[5..], 16)?,
    ])
}
fn luminance(c: [u8; 3]) -> f64 {
    let [r, g, b] = c.map(|v| {
        let x = v as f64 / 255.;
        if x <= 0.04045 {
            x / 12.92
        } else {
            ((x + 0.055) / 1.055).powf(2.4)
        }
    });
    r * 0.2126 + g * 0.7152 + b * 0.0722
}
fn ratio(a: [u8; 3], b: [u8; 3]) -> f64 {
    let (x, y) = (luminance(a), luminance(b));
    (x.max(y) + 0.05) / (x.min(y) + 0.05)
}
fn readable(start: [u8; 3], end: [u8; 3], surface: [u8; 3], target: f64) -> String {
    for n in 0..=100 {
        let v: [u8; 3] = std::array::from_fn(|i| {
            ((start[i] as usize * (100 - n) + end[i] as usize * n) / 100) as u8
        });
        if ratio(v, surface) >= target {
            return format!("#{:02x}{:02x}{:02x}", v[0], v[1], v[2]);
        }
    }
    unreachable!("The ink and surface were checked before generating tokens")
}
fn palette(paper: &str, ink: &str, accent: &str) -> Result<BTreeMap<String, String>> {
    let (bg, fg, brand) = (rgb(paper)?, rgb(ink)?, rgb(accent)?);
    ensure!(ratio(bg, fg) >= 4.5, "Invalid catalog color pair");
    let on = if ratio(brand, [0; 3]) >= ratio(brand, [255; 3]) {
        "#000000"
    } else {
        "#ffffff"
    };
    Ok(BTreeMap::from([
        ("paper".into(), paper.into()),
        ("ink".into(), ink.into()),
        ("muted".into(), readable(bg, fg, bg, 4.5)),
        ("line".into(), readable(bg, fg, bg, 3.0)),
        ("accent".into(), accent.into()),
        ("on-accent".into(), on.into()),
        ("link".into(), readable(brand, fg, bg, 4.5)),
        ("focus".into(), readable(brand, fg, bg, 3.0)),
    ]))
}
fn design(p: &Product, r: &Recipe) -> Result<Value> {
    ensure!(
        DIRECTIONS.contains(&r.direction.as_str()) && ["en", "tr"].contains(&r.lang.as_str()),
        "Unknown direction or language"
    );
    let identity = match r.direction.as_str() {
        "focus" => {
            if p.identity == "utility" {
                "technical"
            } else {
                "utility"
            }
        }
        "story" => {
            if p.identity == "editorial" {
                "expressive"
            } else {
                "editorial"
            }
        }
        _ => &p.identity,
    };
    let (display, radius, default_gap, weight) = match identity {
        "editorial" => ("Georgia, 'Times New Roman', serif", 2, 24, 500),
        "technical" => ("'Segoe UI', Arial, sans-serif", 4, 12, 650),
        "utility" => ("system-ui, sans-serif", 6, 12, 700),
        "craft" => ("'Palatino Linotype', Palatino, Georgia, serif", 12, 16, 700),
        "expressive" => ("'Trebuchet MS', system-ui, sans-serif", 18, 20, 800),
        _ => ("system-ui, sans-serif", 8, 16, 600),
    };
    let gap = match r.density.as_str() {
        "compact" => 12,
        "balanced" => 16,
        "open" => 24,
        "auto" => default_gap,
        _ => anyhow::bail!("Unknown density"),
    };
    let light = palette(&p.paper, &p.ink, &r.accent)?;
    let dark = palette("#16181c", "#f5f4ee", &r.accent)?;
    let notes = p.notes(&r.lang);
    let plan = match r.direction.as_str() {
        "focus" => &notes.focus,
        "story" => &notes.story,
        _ => &notes.composition,
    };
    Ok(
        json!({"schema":"wdes.studio.v1","recipe":r,"identity":identity,"notes":p.notes(&r.lang),
        "layout":plan,"tokens":{"light":light,"dark":dark,"display":display,"body":"system-ui, sans-serif",
        "weight":weight,"radius":radius,"gap":gap,"target":44,"duration":if identity=="utility"||identity=="technical"{140}else{200}}}),
    )
}
pub fn style(path: &Path) -> Result<Value> {
    ensure!(
        path.is_file() && path.metadata()?.len() < 65536,
        "Expected a small Studio system.json file"
    );
    let mut raw: Value = serde_json::from_slice(&fs::read(path)?)?;
    let r: Recipe =
        serde_json::from_value(raw["recipe"].clone()).context("Expected a WDES Studio recipe")?;
    let products = catalog()?;
    let p = products
        .iter()
        .find(|p| p.id == r.profile)
        .context("Unknown profile")?;
    let rebuilt = design(p, &r)?;
    // Only the layout sentence differed in the original v1 focus and story exports.
    let original = match (r.direction.as_str(), r.lang.as_str()) {
        ("focus", "tr") => Some("Karar için gereken bilgileri ve eylemi yan yana getir. İkincil ayrıntılara daha az yer ver."),
        ("focus", "en") => Some("Group the decision facts with the action. Reduce the space given to secondary details."),
        ("story", "tr") => Some("Konuyu görsel veya örnekle tanıt. Açıklamanın ardından ilgili eyleme geç."),
        ("story", "en") => Some("Introduce the subject with an image or example. Let the explanation lead into the action."),
        _ => None,
    };
    if original.is_some_and(|text| raw["layout"] == text) {
        raw["layout"] = rebuilt["layout"].clone();
    }
    ensure!(
        raw == rebuilt,
        "This system differs from its recipe. Re-export the file from Studio."
    );
    let t = &rebuilt["tokens"];
    Ok(
        json!({"identity":rebuilt["identity"],"accent":r.accent,"display":t["display"],"radius":t["radius"],"gap":t["gap"],"headingWeight":t["weight"],"duration":t["duration"]}),
    )
}
fn css(system: &Value) -> String {
    let tokens = &system["tokens"];
    let block = |mode: &str| {
        tokens[mode]
            .as_object()
            .unwrap()
            .iter()
            .map(|(k, v)| format!("  --wdes-{k}: {};\n", v.as_str().unwrap()))
            .collect::<String>()
    };
    let mut out = format!(":root {{\n{}", block("light"));
    for (key, unit) in [
        ("display", ""),
        ("body", ""),
        ("weight", ""),
        ("gap", "px"),
        ("radius", "px"),
        ("target", "px"),
        ("duration", "ms"),
    ] {
        let v = &tokens[key];
        out.push_str(&format!(
            "  --wdes-{key}: {}{unit};\n",
            v.as_str()
                .map(str::to_owned)
                .unwrap_or_else(|| v.to_string())
        ));
    }
    out.push_str(&format!(
        "}}\n:root[data-wdes-theme=\"dark\"] {{\n{}}}\n",
        block("dark")
    ));
    out.push_str(
        "@media (prefers-reduced-motion: reduce) {\n  :root { --wdes-duration: 0ms; }\n}\n",
    );
    out
}
fn markdown(system: &Value, research: &Research) -> String {
    let r = &system["recipe"];
    let notes = &system["notes"];
    let tr = r["lang"] == "tr";
    let titles = if tr {
        [
            "Görev",
            "Yerleşim",
            "Görsel kimlik",
            "Tipografi",
            "Kaçınılacak seçim",
            "Tarayıcı testi",
        ]
    } else {
        [
            "Task",
            "Composition",
            "Visual identity",
            "Type",
            "Avoid",
            "Browser check",
        ]
    };
    let mut out = format!(
        "# {}\n\nWDES · {} · {} · {}\n",
        notes["name"].as_str().unwrap(),
        r["profile"].as_str().unwrap(),
        r["direction"].as_str().unwrap(),
        if tr {
            "Örnek tasarım"
        } else {
            "Design reference"
        }
    );
    for (title, key) in titles
        .iter()
        .zip(["task", "layout", "signature", "type", "avoid", "test"])
    {
        let value = if key == "layout" {
            &system[key]
        } else {
            &notes[key]
        };
        out.push_str(&format!("\n## {title}\n\n{}\n", value.as_str().unwrap()));
        if key == "task" {
            let [heading, style, screen, flow] = if tr {
                ["Tasarım soruları", "Görsel dil", "Ekran", "Akış"]
            } else {
                ["Design questions", "Visual language", "Screen", "Flow"]
            };
            out.push_str(&format!(
                "\n## {heading}\n\n- **{style}** {}\n- **{screen}** {}\n- **{flow}** {}\n",
                research.style, research.screen, research.flow
            ));
        }
        if key == "layout" && *value != notes["composition"] {
            let other = if tr {
                "Alternatif düzen"
            } else {
                "Alternative layout"
            };
            out.push_str(&format!(
                "\n### {other}\n\n{}\n",
                notes["composition"].as_str().unwrap()
            ));
        }
    }
    out.push_str("\n## CSS\n\n```css\n");
    out.push_str(&css(system));
    out.push_str("```\n");
    out
}
pub fn run(args: Args) -> Result<()> {
    let products = catalog()?;
    if args.list {
        let list = products
            .iter()
            .map(|p| json!({"id":p.id,"name":p.notes(&args.lang).name,"keywords":p.keywords}))
            .collect::<Vec<_>>();
        println!("{}", serde_json::to_string_pretty(&list)?);
        return Ok(());
    }
    ensure!(
        args.brief.len() <= 2048,
        "Supply a short product description"
    );
    let hits = ranked(&products, &args.brief);
    let (index, reason) = if let Some(id) = &args.profile {
        (
            products
                .iter()
                .position(|p| &p.id == id)
                .context("Unknown profile. Use studio --list.")?,
            "explicit",
        )
    } else if let Some((reason, index, _, _)) = hits.first() {
        (*index, *reason)
    } else {
        (
            products
                .iter()
                .position(|p| p.id == "general")
                .context("Missing fallback")?,
            "fallback",
        )
    };
    let recipe = |p: &Product, direction: &str| Recipe {
        profile: p.id.clone(),
        direction: direction.into(),
        density: args.density.clone(),
        accent: args.accent.clone().unwrap_or_else(|| p.accent.clone()),
        lang: args.lang.clone(),
    };
    let system = design(&products[index], &recipe(&products[index], &args.direction))?;
    let research: Vec<_> = products
        .iter()
        .map(|p| &p.notes(&args.lang).research)
        .collect();
    let candidates = hits
        .iter()
        .take(3)
        .map(|(_, i, _, terms)| json!({"profile":products[*i].id,"keywords":terms}))
        .collect::<Vec<_>>();
    let selection = json!({"reason":reason,"matches":candidates,"ambiguous":hits.len()>1&&hits[0].2==hits[1].2&&args.profile.is_none()});
    if let Some(dir) = args.out {
        let mut systems = vec![];
        for (p, questions) in products.iter().zip(&research) {
            let mut views = vec![];
            for d in DIRECTIONS {
                let s = design(p, &recipe(p, d))?;
                views.push(json!({"system":s,"css":css(&s),"markdown":markdown(&s, questions)}));
            }
            systems.push(views);
        }
        let data = json!({
            "index": index,
            "direction": DIRECTIONS.iter().position(|&d|d==args.direction),
            "systems": systems,
            "selection": selection,
            "research": research
        });
        let page = PAGE
            .replace("__STYLE__", include_str!("../../assets/studio.css"))
            .replace("__JS__", include_str!("../../assets/studio.js"))
            .replace("__ART__", include_str!("../../assets/studio-art.js"))
            .replace(
                "__DATA__",
                &serde_json::to_string(&data)?.replace('<', "\\u003c"),
            );
        fs::create_dir(&dir).context("Choose a new output directory")?;
        for (name, data) in [
            ("index.html", page),
            ("DESIGN.md", markdown(&system, research[index])),
            ("tokens.css", css(&system)),
            ("system.json", serde_json::to_string_pretty(&system)?),
        ] {
            use std::io::Write;
            fs::File::create_new(dir.join(name))?.write_all(data.as_bytes())?;
        }
    }
    println!(
        "{}",
        serde_json::to_string_pretty(
            &json!({"selection":selection,"system":system,"research":research[index]})
        )?
    );
    Ok(())
}
