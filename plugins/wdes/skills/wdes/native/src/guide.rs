use anyhow::{ensure, Result};

pub fn show(topic: Option<&str>) -> Result<()> {
    let chapters = crate::rules::SOURCES.iter().copied().chain([(
        "QUALITY_GATES.md",
        include_str!("../../references/standard/QUALITY_GATES.md"),
    )]);
    for (file, body) in chapters {
        let key = file.trim_end_matches(".md").to_ascii_lowercase();
        if topic == Some(&key) {
            print!("{body}");
            return Ok(());
        }
        if topic.is_none() {
            let title = body
                .lines()
                .next()
                .unwrap_or_default()
                .trim_start_matches("# ");
            println!("{key:16} {title}");
        }
    }
    ensure!(
        topic.is_none(),
        "Unknown topic. Run wdes-native guide to list standards."
    );
    Ok(())
}
