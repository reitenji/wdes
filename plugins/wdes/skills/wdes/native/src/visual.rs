//! Compare a local viewport with a rendered reference or an exported Figma frame.
use anyhow::{ensure, Context, Result};
use serde_json::{json, Value};
use std::fs;
use std::io::{BufReader, Seek};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use wdes_native::live::local_url;
use wdes_native::util::inside;

#[derive(clap::Args)]
pub struct Args {
    /// Directory containing the local pages or reference export.
    #[arg(long, default_value = ".")]
    project: PathBuf,
    /// Local PNG at 1×, HTML file or loopback URL.
    #[arg(long, required_unless_present = "figma", conflicts_with = "figma")]
    reference: Option<String>,
    /// HTTPS Figma frame link with node-id. Uses FIGMA_TOKEN for the export only.
    #[arg(long)]
    figma: Option<String>,
    /// Project-relative HTML page or loopback URL.
    #[arg(long)]
    page: String,
    /// WIDTHxHEIGHT. Defaults to the reference PNG dimensions or 1280x800 for HTML.
    #[arg(long)]
    viewport: Option<String>,
    /// Ignore per-channel differences up to this many RGB levels (0–255).
    #[arg(long, default_value_t = 0)]
    tolerance: u8,
    /// Exit 1 if more than this percentage of pixels changed (0–100).
    #[arg(long)]
    max_change: Option<f64>,
    /// Language of the HTML report.
    #[arg(long, default_value = "en", value_parser = ["en", "tr"])]
    lang: String,
    /// New report directory including local images, index.html and result.json.
    #[arg(long)]
    out: PathBuf,
}

const BRIDGE: &str = include_str!("../../scripts/visual.cjs");
const REPORT: &str = include_str!("../../assets/visual.html");

fn dimensions(w: u32, h: u32) -> Result<[u32; 2]> {
    ensure!(
        (1..=4096).contains(&w) && (1..=4096).contains(&h) && w * h <= 12_000_000,
        "Choose dimensions up to 4096 px per side and 12 megapixels in total"
    );
    Ok([w, h])
}

fn viewport(value: &str) -> Result<[u32; 2]> {
    let (width, height) = value.split_once('x').context("Expected WIDTHxHEIGHT")?;
    dimensions(width.parse()?, height.parse()?)
}

fn frame_link(link: &str) -> Result<(String, String)> {
    let url = url::Url::parse(link)?;
    ensure!(
        url.scheme() == "https"
            && matches!(url.host_str(), Some("www.figma.com" | "figma.com"))
            && url.port().is_none()
            && url.username().is_empty()
            && url.password().is_none(),
        "Expected an HTTPS link on figma.com"
    );
    let mut parts = url.path_segments().context("Missing Figma path")?;
    ensure!(
        matches!(parts.next(), Some("file" | "design")),
        "Select a design frame"
    );
    let key = parts.next().context("Missing Figma file key")?;
    ensure!(
        !key.is_empty() && key.len() <= 128 && key.bytes().all(|c| c.is_ascii_alphanumeric()),
        "Invalid Figma file key"
    );
    let mut nodes = url.query_pairs().filter(|(k, _)| k == "node-id");
    let id = nodes
        .next()
        .context("Missing frame node-id")?
        .1
        .replace('-', ":");
    let (a, b) = id.split_once(':').context("Invalid frame node-id")?;
    ensure!(
        nodes.next().is_none()
            && [a, b]
                .iter()
                .all(|s| !s.is_empty() && s.len() <= 20 && s.bytes().all(|c| c.is_ascii_digit())),
        "Select one numeric frame node-id"
    );
    Ok((key.to_owned(), id))
}

fn bridge(root: &Path, request: Value) -> Result<()> {
    let mut input = tempfile::tempfile()?;
    serde_json::to_writer(&mut input, &request)?;
    input.rewind()?;
    let mut node =
        Command::new(which::which("node").context("Node.js is required for visual review")?);
    node.args(["-e", BRIDGE])
        .stdin(Stdio::from(input))
        .current_dir(root);
    if request.get("figma").is_some() {
        ensure!(
            std::env::var("FIGMA_TOKEN").is_ok_and(|s| !s.trim().is_empty()),
            "Set FIGMA_TOKEN for frame export, or supply a local PNG with --reference"
        );
        node.env_remove("NODE_OPTIONS");
    } else {
        node.env_remove("FIGMA_TOKEN");
    }
    ensure!(
        node.status()?.success(),
        "Visual review stopped before comparison"
    );
    Ok(())
}

struct Image {
    size: [u32; 2],
    pixels: Vec<u8>,
}

impl Image {
    fn decode(path: &Path) -> Result<Self> {
        ensure!(
            path.metadata()?.len() <= 48 * 1024 * 1024,
            "PNG exceeds 48 MiB"
        );
        let mut decoder = png::Decoder::new(BufReader::new(fs::File::open(path)?));
        decoder.set_transformations(png::Transformations::normalize_to_color8());
        let mut reader = decoder.read_info().context("Cannot read PNG")?;
        let info = reader.info();
        let size = dimensions(info.width, info.height)?;
        ensure!(info.animation_control.is_none(), "Provide a static PNG");
        let mut raw = vec![
            0;
            reader
                .output_buffer_size()
                .filter(|n| *n <= 48_000_000)
                .context("Oversized PNG")?
        ];
        let frame = reader.next_frame(&mut raw)?;
        raw.truncate(frame.buffer_size());
        let channels = frame.color_type.samples();
        // Browser captures have an opaque white backdrop. Match transparent
        // Figma exports to that surface, stripping unneeded source metadata.
        let pixels = if channels == 3 {
            raw
        } else {
            let mut rgb = Vec::with_capacity(raw.len() / channels * 3);
            for p in raw.chunks_exact(channels) {
                let alpha = if channels == 1 {
                    255
                } else {
                    u32::from(p[channels - 1])
                };
                for n in 0..3 {
                    let value = u32::from(p[if channels <= 2 { 0 } else { n }]);
                    rgb.push(((value * alpha + 255 * (255 - alpha) + 127) / 255) as u8);
                }
            }
            rgb
        };
        Ok(Self { size, pixels })
    }

    fn save(&self, path: &Path) -> Result<()> {
        let mut encoder = png::Encoder::new(fs::File::create(path)?, self.size[0], self.size[1]);
        encoder.set_color(png::ColorType::Rgb);
        encoder.set_depth(png::BitDepth::Eight);
        let mut writer = encoder.write_header()?;
        writer.write_image_data(&self.pixels)?;
        writer.finish()?;
        Ok(())
    }
}

fn compare(reference: &Image, actual: &Image, tolerance: u8) -> Result<(usize, Image)> {
    ensure!(
        reference.size == actual.size,
        "Screenshot size differs from reference. Use a matching 1× PNG."
    );
    let mut changes = 0;
    let mut pixels = Vec::with_capacity(actual.pixels.len());
    let (before, _) = reference.pixels.as_chunks::<3>();
    let (after, _) = actual.pixels.as_chunks::<3>();
    for (a, b) in before.iter().zip(after) {
        let delta = a[0]
            .abs_diff(b[0])
            .max(a[1].abs_diff(b[1]))
            .max(a[2].abs_diff(b[2]));
        if delta > tolerance {
            changes += 1;
            pixels.extend_from_slice(&[255, 192 - delta / 2, 54]);
        } else {
            let shade = 16 + ((u16::from(a[0]) + u16::from(a[1]) + u16::from(a[2])) / 10) as u8;
            pixels.extend_from_slice(&[shade; 3]);
        }
    }
    Ok((
        changes,
        Image {
            size: actual.size,
            pixels,
        },
    ))
}

pub fn run(args: Args) -> Result<u8> {
    ensure!(args.project.is_dir(), "Expected a project directory");
    ensure!(
        args.max_change.is_none_or(|n| (0.0..=100.0).contains(&n)),
        "Use a percentage between 0 and 100"
    );
    let output = std::path::absolute(&args.out)?;
    ensure!(!output.try_exists()?, "Choose a new report directory");
    let parent = output
        .parent()
        .filter(|p| p.is_dir())
        .context("Missing report parent directory")?;
    let stage = tempfile::Builder::new()
        .prefix("wdes-visual-")
        .tempdir_in(parent)?;
    let dir = stage.path();
    let target = local_url(&args.project, &args.page)?;
    let requested = args.viewport.as_deref().map(viewport).transpose()?;
    let png = dir.join("reference.png");
    let shot = dir.join("actual.png");
    let mut pages = Vec::new();
    let (imported, kind) = match (args.reference, args.figma) {
        (Some(path), None)
            if Path::new(&path)
                .extension()
                .is_some_and(|ext| ext.eq_ignore_ascii_case("png")) =>
        {
            (Some(Image::decode(&inside(&args.project, &path)?)?), "PNG")
        }
        (Some(page), None) => {
            let url = local_url(&args.project, &page)?;
            pages.push(json!({"url":url.as_str(),"out":serde_json::to_value(&png)?}));
            (None, "HTML")
        }
        (None, Some(url)) => {
            let (key, id) = frame_link(&url)?;
            bridge(
                dir,
                json!({"figma":{"key":key,"id":id,"out":serde_json::to_value(&png)?}}),
            )?;
            (Some(Image::decode(&png)?), "Figma")
        }
        _ => anyhow::bail!("Supply --reference or --figma"),
    };
    let [width, height] = requested
        .or_else(|| imported.as_ref().map(|p| p.size))
        .unwrap_or([1280, 800]);
    if let Some(image) = &imported {
        ensure!(
            image.size == [width, height],
            "Reference is {}x{}, requested {}x{}. Export a matching 1× PNG.",
            image.size[0],
            image.size[1],
            width,
            height
        );
    }
    pages.push(json!({"url":target.as_str(),"out":serde_json::to_value(&shot)?}));
    bridge(
        &args.project,
        json!({"pages":pages,"viewport":{"width":width,"height":height}}),
    )?;
    let reference = if let Some(image) = imported {
        image.save(&png)?;
        image
    } else {
        Image::decode(&png)?
    };
    let actual = Image::decode(&shot)?;
    ensure!(actual.size == [width, height], "Browser viewport mismatch");
    let (count, map) = compare(&reference, &actual, args.tolerance)?;
    map.save(&dir.join("changes.png"))?;
    let percent = 100.0 * count as f64 / f64::from(width * height);
    let exceeded = args.max_change.is_some_and(|limit| percent > limit);
    let result = json!({"reference":kind,"width":width,"height":height,"changedPixels":count,
        "totalPixels":width*height,"changedPercent":percent,"tolerance":args.tolerance,
        "maxChange":args.max_change,"exceeded":exceeded});
    let tr = args.lang == "tr";
    let percentage = |v: String| {
        if tr {
            format!("%{}", v.replace('.', ","))
        } else {
            format!("{v}%")
        }
    };
    let state = match args.max_change.map(|limit| percentage(limit.to_string())) {
        None if tr => "İnceleme için".to_owned(),
        None => "For review".to_owned(),
        Some(limit) if tr && exceeded => format!("{limit} sınırı aşıldı"),
        Some(limit) if tr => format!("{limit} sınırı içinde"),
        Some(limit) if exceeded => format!("Exceeded {limit} limit"),
        Some(limit) => format!("Within {limit} limit"),
    };
    let mut html = REPORT.replace("{{lang}}", &args.lang);
    for (key, english, turkish) in [
        ("{{title}}", "Visual review", "Görsel inceleme"),
        ("{{metrics}}", "Measurements", "Ölçümler"),
        ("{{changed}}", "Changed area", "Değişen alan"),
        ("{{pixels}}", "Changed pixels", "Farklı piksel"),
        ("{{size}}", "Image size", "Görüntü boyutu"),
        ("{{rgb}}", "RGB channel tolerance", "RGB kanal toleransı"),
        ("{{intro}}", "Color marks differences above the tolerance. Select an image to open it at full size.", "Renkli alanlar toleransı aşan farkları gösterir. Görselleri tam boyutta açmak için seç."),
        ("{{open_reference}}", "Open reference image", "Referans görüntüsünü aç"),
        ("{{reference}}", "Reference", "Referans"),
        ("{{actual}}", "Page under review", "İncelenen sayfa"),
        ("{{open_actual}}", "Open page image", "Sayfa görüntüsünü aç"),
        ("{{open_diff}}", "Open difference map", "Fark haritasını aç"),
        ("{{diff}}", "Difference map", "Fark haritası"),
        ("{{note}}", "Fonts, browsers and operating systems can affect rendering.", "Yazı tipi, tarayıcı ve işletim sistemi çizimi etkileyebilir."),
        ("{{json}}", "Open measurements", "Ölçümleri aç"),
    ] {
        html = html.replace(key, if tr { turkish } else { english });
    }
    let html = html
        .replace("{{state}}", &state)
        .replace("{{source}}", kind)
        .replace("{{percent}}", &percentage(format!("{percent:.5}")))
        .replace("{{count}}", &count.to_string())
        .replace("{{width}}", &width.to_string())
        .replace("{{height}}", &height.to_string())
        .replace("{{tolerance}}", &args.tolerance.to_string());
    fs::write(dir.join("index.html"), html)?;
    fs::write(dir.join("result.json"), serde_json::to_vec_pretty(&result)?)?;
    ensure!(
        !output.try_exists()?,
        "Report directory appeared during rendering"
    );
    fs::rename(dir, &output)?;
    println!("{result}");
    Ok(u8::from(exceeded))
}
