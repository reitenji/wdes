use anyhow::{Context, Result};

macro_rules! guides {
    ($($name:literal),+ $(,)?) => {
        &[$(($name, include_str!(concat!("../../references/commands/", $name, ".md")))),+]
    };
}

const GUIDES: &[(&str, &str)] = guides![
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

pub fn show(focus: Option<&str>) -> Result<()> {
    if let Some(focus) = focus {
        let (_, guide) = GUIDES
            .iter()
            .find(|(name, _)| *name == focus)
            .context("Unknown workflow. Run wdes-native guide to list focus commands.")?;
        print!("{guide}");
    } else {
        for (name, guide) in GUIDES {
            println!(
                "{name:12} {}",
                guide
                    .lines()
                    .next()
                    .unwrap_or_default()
                    .trim_start_matches("# ")
            );
        }
    }
    Ok(())
}
