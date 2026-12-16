use serde_json::Value;
use std::fs;
use std::path::Path;
use std::process::Command;
use tiny_http::{Header, Response, Server};

fn project() -> tempfile::TempDir {
    let root = tempfile::tempdir().unwrap();
    let html = "<!doctype html><style>html,body{margin:0;background:white}</style>";
    fs::write(root.path().join("base.html"), html).unwrap();
    let patch = "<div style='width:8px;height:6px;background:rgb(245,255,255)'></div>";
    fs::write(root.path().join("page.html"), format!("{html}{patch}")).unwrap();
    root
}

fn visual(root: &Path, name: &str) -> Command {
    let mut cmd = Command::new(env!("CARGO_BIN_EXE_wdes-native"));
    cmd.env_remove("FIGMA_TOKEN")
        .args(["visual", "--project"])
        .arg(root)
        .args(["--page", "page.html", "--out"])
        .arg(root.join(name));
    cmd
}

fn reject(root: &Path, args: &[&str], message: &str) {
    let output = visual(root, "invalid").args(args).output().unwrap();
    assert_eq!(output.status.code(), Some(2), "{args:?} {output:?}");
    assert!(output.stdout.is_empty());
    let error = String::from_utf8(output.stderr).unwrap();
    assert!(error.contains(message), "{args:?} {error}");
    assert!(!root.join("invalid").exists());
}

#[test]
fn rejects_untrusted_inputs_and_invalid_dimensions_before_capture() {
    let fixture = project();
    let root = fixture.path();
    reject(
        root,
        &["--reference", "https://example.org"],
        "local development server",
    );
    reject(
        root,
        &["--reference", "http://test@localhost:8080"],
        "without credentials",
    );
    reject(
        root,
        &[
            "--figma",
            "https://www.figma.com.example.org/design/abc/x?node-id=1-2",
        ],
        "figma.com",
    );
    reject(
        root,
        &[
            "--figma",
            "https://www.figma.com/design/abc/x?node-id=1-2&node-id=3-4",
        ],
        "one numeric",
    );
    reject(
        root,
        &["--reference", "base.html", "--viewport", "4096x4096"],
        "12 megapixels",
    );
    reject(
        root,
        &["--reference", "base.html", "--max-change", "NaN"],
        "percentage",
    );
    reject(
        root,
        &["--reference", "base.html", "--max-change", "101"],
        "percentage",
    );
    fs::write(root.join("bad.png"), "no PNG").unwrap();
    reject(root, &["--reference", "bad.png"], "Cannot read PNG");
    let result = visual(root, "page.html")
        .args(["--reference", "base.html"])
        .output()
        .unwrap();
    assert_eq!(result.status.code(), Some(2));
    assert!(String::from_utf8(result.stderr)
        .unwrap()
        .contains("new report directory"));
}

#[test]
#[ignore = "requires Node.js"]
fn figma_export_uses_a_scoped_token_and_handles_failed_responses_offline() {
    let fixture = project();
    reject(
        fixture.path(),
        &["--figma", "https://www.figma.com/design/abc/x?node-id=1-2"],
        "FIGMA_TOKEN",
    );
    let status = Command::new("node")
        .env_remove("FIGMA_TOKEN")
        .args(["--test", "tests/visual-export.cjs"])
        .current_dir(env!("CARGO_MANIFEST_DIR"))
        .status()
        .unwrap();
    assert!(status.success());
}

fn review(root: &Path, name: &str, args: &[&str], code: i32) -> Value {
    let output = visual(root, name).args(args).output().unwrap();
    assert_eq!(output.status.code(), Some(code), "{output:?}");
    let dir = root.join(name);
    let result: Value =
        serde_json::from_slice(&fs::read(dir.join("result.json")).unwrap()).unwrap();
    assert_eq!(
        result,
        serde_json::from_slice::<Value>(&output.stdout).unwrap()
    );
    let html = fs::read_to_string(dir.join("index.html")).unwrap();
    for image in ["reference.png", "actual.png", "changes.png"] {
        assert!(dir.join(image).is_file() && html.contains(image));
    }
    assert!(!html.contains("{{") && !html.contains("<script"));
    result
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn local_capture_rejects_redirects_websockets_and_navigation_away() {
    let fixture = project();
    let root = fixture.path();
    let server = Server::http("127.0.0.1:0").unwrap();
    let origin = format!("http://{}", server.server_addr());
    let cases = ["page", "redirect", "asset", "socket", "post", "leave"];
    let (outputs, requests) = std::thread::scope(|scope| {
        let worker = scope.spawn(|| {
            let mut paths = Vec::new();
            for request in server.incoming_requests() {
                paths.push(request.url().to_owned());
                let response = match request.url() {
                    "/redirect" => Response::from_string("")
                        .with_status_code(302)
                        .with_header(Header::from_bytes("Location", "/followed").unwrap()),
                    "/asset" => Response::from_string("<img src='/redirect'>"),
                    "/socket" => Response::from_string(
                        "<script>new WebSocket('ws://' + location.host + '/ws')</script>",
                    ),
                    "/post" => {
                        Response::from_string("<script>fetch('/write', {method:'POST'})</script>")
                    }
                    "/leave" => {
                        Response::from_string("<script>location.replace('about:blank')</script>")
                    }
                    _ => Response::from_string("<p>Local</p>"),
                };
                let _ = request.respond(
                    response.with_header(Header::from_bytes("Content-Type", "text/html").unwrap()),
                );
            }
            paths
        });
        let outputs = cases.map(|name| {
            visual(root, name)
                .args([
                    "--reference",
                    &format!("{origin}/{name}"),
                    "--viewport",
                    "64x48",
                ])
                .output()
        });
        server.unblock();
        (outputs, worker.join().unwrap())
    });
    for (name, output) in cases.into_iter().zip(outputs) {
        let output = output.unwrap();
        let allowed = name == "page";
        assert_eq!(
            output.status.code(),
            Some(if allowed { 0 } else { 2 }),
            "{name}: {output:?}"
        );
        assert_eq!(root.join(name).exists(), allowed);
    }
    assert!(
        !requests
            .iter()
            .any(|path| matches!(path.as_str(), "/followed" | "/ws" | "/write")),
        "{requests:?}"
    );
}

#[test]
#[ignore = "requires Chromium and Playwright"]
fn offline_html_and_png_comparisons_count_pixels_and_preserve_failed_evidence() {
    let fixture = project();
    let root = fixture.path();
    let count = review(
        root,
        "review",
        &[
            "--reference",
            "base.html",
            "--viewport",
            "64x48",
            "--tolerance",
            "9",
            "--max-change",
            "1",
        ],
        1,
    );
    let english = fs::read_to_string(root.join("review/index.html")).unwrap();
    assert!(english.contains(r#"lang="en""#) && english.contains("1.56250%"));
    assert!(english.contains("Exceeded 1%"));
    assert_eq!(count["changedPixels"], 48);
    assert_eq!(count["changedPercent"], 1.5625);
    assert_eq!(count["exceeded"], true);

    let png = "review/reference.png";
    reject(
        root,
        &["--reference", png, "--viewport", "48x64"],
        "Reference is 64x48",
    );
    let within = review(
        root,
        "accepted",
        &["--reference", png, "--tolerance", "10", "--max-change", "0"],
        0,
    );
    assert_eq!(within["reference"], "PNG");
    assert_eq!(within["width"], 64);
    assert_eq!(within["height"], 48);
    assert_eq!(within["changedPixels"], 0);
    assert_eq!(within["exceeded"], false);
    let equal = review(
        root,
        "equal",
        &["--reference", png, "--max-change", "1.5625", "--lang", "tr"],
        0,
    );
    let turkish = fs::read_to_string(root.join("equal/index.html")).unwrap();
    assert!(turkish.contains(r#"lang="tr""#) && turkish.contains("%1,56250"));
    assert!(turkish.contains("%1,5625 sınırı içinde"));
    assert_eq!(equal["changedPixels"], 48);
    assert_eq!(equal["exceeded"], false);
}
