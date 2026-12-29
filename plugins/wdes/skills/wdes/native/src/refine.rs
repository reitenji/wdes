//! Reversible design trials on a single static page. Only the CLI owns source writes.
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use anyhow::{bail, ensure, Context, Result};
use serde_json::{json, Value};
use wdes_native::util::{digest, inside};

const ENGINE: &str = concat!(
    "'use strict';\nconst embeddedPaint = (() => {\n",
    include_str!("../../scripts/paint.cjs"),
    "\nreturn { authoredPaint, paintGuard }; })();\n",
    include_str!("../../scripts/refine.cjs"),
);
const MARKER: &str = "<!-- wdes-refine-v1 ";
const END: &str = "</style><!-- /wdes-refine -->";

#[derive(clap::Args)]
pub struct Brief {
    #[arg(long, default_value = ".")]
    project: PathBuf,
    /// Optional project sector or subject.
    #[arg(long, default_value = "")]
    sector: String,
    /// Describe the audience and the decision they need to make.
    #[arg(long, default_value = "")]
    audience: String,
    /// Lead style. Auto considers page structure, subject and project preferences.
    #[arg(long, default_value = "auto", value_parser = ["auto","editorial","utility","technical","craft","expressive","neutral"])]
    identity: String,
    /// Optional six-digit brand color, e.g. #166859.
    #[arg(long)]
    accent: Option<String>,
}

#[derive(clap::Args)]
pub struct Motion {
    #[arg(long, default_value = "calm", value_parser = ["calm","brisk","playful","off"])]
    pub motion: String,
    /// Save the generated CSS to a new file.
    #[arg(long)]
    pub out: Option<PathBuf>,
}

#[derive(clap::Args)]
pub struct Args {
    #[command(flatten)]
    brief: Brief,
    /// Studio system.json. Rebuild approved style values from its recipe.
    #[arg(long, conflicts_with_all = ["undo", "identity", "accent"])]
    system: Option<PathBuf>,
    /// UTF-8 HTML file relative to the project.
    #[arg(long)]
    page: String,
    /// Unique primary control to assess. Defaults to the first main action.
    #[arg(long)]
    action: Option<String>,
    /// Select a measured candidate by its report ID, subject to the same checks.
    #[arg(long, conflicts_with = "undo")]
    choose: Option<String>,
    /// New evidence directory with a report, CSS and screenshots.
    #[arg(long, required_unless_present = "undo", conflicts_with = "undo")]
    out: Option<PathBuf>,
    /// Test and write the selected design, preserving the prior HTML for undo.
    #[arg(long, conflicts_with = "undo")]
    apply: bool,
    /// Revert the last unchanged WDES refinement.
    #[arg(long)]
    undo: bool,
    /// Motion profile. Auto follows the selected identity.
    #[arg(long, default_value = "auto", value_parser = ["auto","calm","brisk","playful","off"])]
    motion: String,
}

fn settings(brief: &Brief) -> Result<Value> {
    ensure!(brief.project.is_dir(), "Supply a project directory");
    if let Some(hex) = &brief.accent {
        ensure!(
            hex.starts_with('#')
                && hex.len() == 7
                && hex[1..].bytes().all(|b| b.is_ascii_hexdigit()),
            "Expected a six-digit hex color"
        );
    }
    ensure!(
        brief.sector.len() <= 1024 && brief.audience.len() <= 1024,
        "Use a short brief"
    );
    Ok(json!({
        "sector":brief.sector,"audience":brief.audience,"identity":brief.identity,"accent":brief.accent,
        "votes":wdes_native::live::preference_scores(&brief.project)?
    }))
}

fn engine(root: &Path, options: &Value) -> Result<Value> {
    let node = which::which("node").context("Install Node.js for design generation")?;
    // Send the script and runtime data through stdin to avoid shell arguments and OS size limits.
    let mut script = tempfile::tempfile()?;
    script.write_all(ENGINE.as_bytes())?;
    writeln!(
        script,
        "\nmain({options}).catch(e=>{{console.error(e.message);process.exitCode=1}});"
    )?;
    std::io::Seek::rewind(&mut script)?;
    let out = Command::new(node)
        .arg("-")
        .current_dir(root)
        .stdin(Stdio::from(script))
        .output()?;
    ensure!(
        out.status.success(),
        "Design generation failed: {}",
        String::from_utf8_lossy(&out.stderr)
    );
    Ok(serde_json::from_slice(&out.stdout)?)
}

pub fn identity(brief: Brief) -> Result<()> {
    let mut opts = settings(&brief)?;
    opts["mode"] = "identity".into();
    println!(
        "{}",
        serde_json::to_string_pretty(&engine(&brief.project, &opts)?)?
    );
    Ok(())
}

pub fn motion(args: Motion) -> Result<()> {
    let result = engine(
        Path::new("."),
        &json!({"mode":"motion","motion":args.motion}),
    )?;
    let css = result["css"].as_str().context("No motion stylesheet")?;
    if let Some(path) = args.out {
        fs::File::create_new(path)?.write_all(css.as_bytes())?;
    } else {
        print!("{css}");
    }
    Ok(())
}

fn updated(original: &str, css: &str) -> Result<String> {
    ensure!(
        !original.contains(MARKER),
        "Undo the current refinement first"
    );
    let lower = original.to_ascii_lowercase();
    ensure!(
        lower.matches("</head>").count() == 1,
        "Expected one explicit closing head tag"
    );
    ensure!(
        !css.contains('<') && !css.is_empty() && css.len() < 65536,
        "Invalid generated CSS"
    );
    let hash = digest(original.as_bytes());
    let signature = digest(css.as_bytes());
    let i = lower.find("</head>").unwrap();
    Ok(format!(
        "{}{MARKER}{hash} {signature} --><style data-wdes-refine>{css}{END}{}",
        &original[..i],
        &original[i..]
    ))
}

fn reverted(source: &str) -> Result<String> {
    let (before, tail) = source
        .split_once(MARKER)
        .context("No WDES refinement to undo")?;
    let (meta, tail) = tail
        .split_once(" --><style data-wdes-refine>")
        .context("Invalid refinement")?;
    let (hash, signature) = meta.split_once(' ').context("Invalid signature")?;
    let (css, after) = tail.split_once(END).context("Missing style terminator")?;
    let original = format!("{before}{after}");
    ensure!(
        digest(original.as_bytes()) == hash && digest(css.as_bytes()) == signature,
        "The page changed after refinement. Preserve those edits and undo manually."
    );
    Ok(original)
}

fn replace(path: &Path, expected: &str, replacement: &str) -> Result<()> {
    let mut temp = tempfile::NamedTempFile::new_in(path.parent().context("No parent")?)?;
    temp.write_all(replacement.as_bytes())?;
    temp.as_file()
        .set_permissions(fs::metadata(path)?.permissions())?;
    temp.as_file().sync_all()?;
    ensure!(
        fs::read(path)? == expected.as_bytes(),
        "Page changed during review. No edits applied."
    );
    temp.persist(path)?;
    Ok(())
}

pub fn run(args: Args) -> Result<()> {
    let root = &args.brief.project;
    let path = inside(root, &args.page)?;
    ensure!(
        path.is_file()
            && path.extension().is_some_and(|v| matches!(
                v.to_string_lossy().to_ascii_lowercase().as_str(),
                "html" | "htm"
            )),
        "Select a static HTML file"
    );
    ensure!(
        !fs::symlink_metadata(root.join(&args.page))?.is_symlink(),
        "Select the actual HTML file"
    );
    let source = fs::read_to_string(&path)?;
    if args.undo {
        replace(&path, &source, &reverted(&source)?)?;
        println!("{}", json!({"restored":true}));
        return Ok(());
    }
    if args.apply {
        updated(&source, "/* check */")?;
    }
    let mut cfg = settings(&args.brief)?;
    if let Some(system) = args.system {
        let style = crate::studio::style(&system)?;
        cfg["identity"] = style["identity"].clone();
        cfg["accent"] = style["accent"].clone();
        cfg["studio"] = style;
    }
    let out = std::path::absolute(args.out.context("Missing output directory")?)?;
    let url = url::Url::from_file_path(path.canonicalize()?)
        .map_err(|_| anyhow::anyhow!("Invalid file location"))?;
    cfg["url"] = url.as_str().into();
    cfg["out"] = serde_json::to_value(&out)?;
    cfg["motion"] = args.motion.into();
    cfg["action"] = json!(args.action);
    cfg["choose"] = json!(args.choose);
    fs::create_dir(&out).context("Choose a new output directory")?;
    let mut result = engine(root, &cfg)?;
    // Keep content-derived fingerprints private to the two browser runs.
    cfg["verifyDetails"] = result
        .as_object_mut()
        .context("Invalid refinement result")?
        .remove("verifyDetails")
        .context("Missing verification details")?;
    result["applied"] = false.into();
    if args.apply && result["eligible"] == true {
        let css = fs::read_to_string(out.join("chosen.css"))?;
        let new = updated(&source, &css)?;
        replace(&path, &source, &new)?;
        cfg["mode"] = "verify".into();
        cfg["expected"] = result["selected"]["checks"].clone();
        if let Err(error) = engine(root, &cfg) {
            replace(&path, &new, &source)?;
            bail!("Verification failed. Original restored. {error}");
        }
        result["applied"] = true.into();
    }
    let bytes = serde_json::to_vec_pretty(&result)?;
    fs::File::create_new(out.join("report.json"))?.write_all(&bytes)?;
    println!("{}", String::from_utf8_lossy(&bytes));
    Ok(())
}
