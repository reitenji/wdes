use serde_json::{json, Value};
use std::{fs, path::Path, process::Command};

fn run(dir: &Path, args: &[&str], success: bool) -> String {
    let output = Command::new(env!("CARGO_BIN_EXE_wdes-native"))
        .current_dir(dir)
        .args(args)
        .output()
        .unwrap();
    let error = String::from_utf8(output.stderr).unwrap();
    assert_eq!(output.status.success(), success, "{args:?} {error}");
    if success {
        assert!(!error.contains("private7632"));
        String::from_utf8(output.stdout).unwrap()
    } else {
        error
    }
}

fn parsed(dir: &Path, args: &[&str]) -> Value {
    serde_json::from_str(&run(dir, args, true)).unwrap()
}

#[test]
#[ignore = "needs Playwright with Chromium"]
fn rendered_studio_exports_the_same_tokens_as_the_cli() {
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path();
    parsed(
        root,
        &["studio", "rezervasyon", "--lang", "tr", "--out", "studio"],
    );
    parsed(
        root,
        &[
            "studio",
            "rezervasyon",
            "--lang",
            "tr",
            "--density",
            "open",
            "--accent",
            "#f0eafd",
            "--out",
            "expected",
        ],
    );
    let result = Command::new("node")
        .arg("tests/studio.cjs")
        .arg(root.join("studio"))
        .output()
        .unwrap();
    assert!(result.status.success(), "{result:?}");
}

#[test]
fn lists_localized_profiles_without_writing_files() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let catalog: Vec<Value> =
        serde_json::from_str(include_str!("../../references/studio/products.json")).unwrap();
    for lang in ["en", "tr"] {
        let list = parsed(dir, &["studio", "--list", "--lang", lang]);
        let rows = list.as_array().unwrap();
        assert_eq!(rows.len(), catalog.len());
        for product in &catalog {
            let item = rows.iter().find(|row| row["id"] == product["id"]).unwrap();
            assert_eq!(item["name"], product[lang]["name"]);
            assert_eq!(item["keywords"], product["keywords"]);
        }
    }
    assert!(fs::read_dir(dir).unwrap().next().is_none());
}

#[test]
fn studio_offers_distinct_reference_layouts_without_exporting_private_briefs() {
    let tmp = tempfile::tempdir().unwrap();
    for lang in ["en", "tr"] {
        let mut layouts = std::collections::HashSet::new();
        for product in ["commerce", "dashboard", "booking"] {
            for direction in ["signature", "focus", "story"] {
                let result = parsed(
                    tmp.path(),
                    &[
                        "studio",
                        "private7632",
                        "--lang",
                        lang,
                        "--profile",
                        product,
                        "--direction",
                        direction,
                    ],
                );
                let layout = result["system"]["layout"].as_str().unwrap();
                assert!(!result.to_string().contains("private7632"));
                assert!(
                    layouts.insert(layout.to_owned()),
                    "{lang} {product} {direction} repeated {layout}"
                );
            }
        }
    }
}

#[test]
fn design_questions_follow_the_selected_product_without_changing_saved_recipes() {
    let tmp = tempfile::tempdir().unwrap();
    let catalog: Vec<Value> =
        serde_json::from_str(include_str!("../../references/studio/products.json")).unwrap();
    for (lang, id) in [("tr", "booking"), ("en", "checkout")] {
        let output = parsed(
            tmp.path(),
            &[
                "studio",
                "blog",
                "--lang",
                lang,
                "--profile",
                id,
                "--out",
                lang,
            ],
        );
        let product = catalog.iter().find(|p| p["id"] == id).unwrap();
        let notes = fs::read_to_string(tmp.path().join(lang).join("DESIGN.md")).unwrap();
        for key in ["style", "screen", "flow"] {
            let question = output["research"][key].as_str().expect("missing question");
            assert!(!question.trim().is_empty());
            assert_eq!(question, product[lang]["research"][key]);
            assert!(notes.contains(question));
        }
        assert!(output["system"]["notes"].get("research").is_none());
    }
}

#[test]
fn matches_whole_phrases_across_languages_and_punctuation() {
    let tmp = tempfile::tempdir().unwrap();
    for (text, lang, profile, term) in [
        ("ALIŞVERİŞ / SEPETİ", "en", "commerce", "alisveris sepeti"),
        ("Ürün kataloğu", "tr", "commerce", "urun katalogu"),
        ("COFFEE-Shop!", "tr", "menu", "coffee shop"),
        ("  coffee   shop  ", "en", "menu", "coffee shop"),
    ] {
        let output = parsed(tmp.path(), &["studio", text, "--lang", lang]);
        let selection = &output["selection"];
        assert_eq!(selection["reason"], "matched");
        assert_eq!(selection["ambiguous"], false);
        assert_eq!(selection["matches"][0]["keywords"], json!([term]));
        assert_eq!(output["system"]["recipe"]["profile"], profile);
        assert_eq!(output["system"]["recipe"]["lang"], lang);
    }
}

#[test]
fn handles_ties_explicit_overrides_and_fallbacks() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let brief = "blog dashboard dashboard";
    let tied = parsed(dir, &["studio", brief]);
    assert_eq!(tied["selection"]["ambiguous"], true);
    let a = parsed(dir, &["studio", "developer docs payment page"]);
    let b = parsed(
        dir,
        &["studio", "developer docs developer docs payment page"],
    );
    assert_eq!(a["selection"], b["selection"]);
    let explicit = parsed(dir, &["studio", brief, "--profile", "docs"]);
    assert_eq!(explicit["selection"]["reason"], "explicit");
    assert_eq!(explicit["selection"]["ambiguous"], false);
    assert_eq!(explicit["system"]["recipe"]["profile"], "docs");
    for args in [&["studio"][..], &["studio", "workshopper"]] {
        let output = parsed(dir, args);
        assert_eq!(output["selection"]["reason"], "fallback");
        assert_eq!(output["selection"]["matches"], json!([]));
        assert_eq!(output["system"]["recipe"]["profile"], "general");
    }
    run(dir, &["studio", "--profile", "unknown"], false);
}

#[test]
fn exports_the_same_system_without_reflecting_the_brief_or_overwriting_files() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let args = [
        "studio",
        "Randevu </script>private7632",
        "--lang",
        "tr",
        "--accent",
        "#123abc",
        "--direction",
        "story",
        "--density",
        "compact",
    ];
    let stdout = run(dir, &[&args[..], &["--out", "studio"]].concat(), true);
    assert!(!stdout.contains("private7632"));
    let result: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(result, parsed(dir, &args));
    let system = &result["system"];
    assert_eq!(system["schema"], "wdes.studio.v1");
    assert_eq!(
        system["recipe"],
        json!({
            "profile":"booking", "lang":"tr", "accent":"#123abc",
            "direction":"story", "density":"compact"
        })
    );
    assert_eq!(system["identity"], "editorial");
    assert_eq!(system["tokens"]["gap"], 12);
    let read = |name| fs::read_to_string(dir.join("studio").join(name)).unwrap();
    let files = ["index.html", "DESIGN.md", "tokens.css", "system.json"];
    let originals = files.map(read);
    for data in &originals {
        assert!(!data.is_empty() && !data.contains("private7632"));
    }
    assert_eq!(
        &serde_json::from_str::<Value>(&read("system.json")).unwrap(),
        system
    );
    let css = read("tokens.css");
    assert!(css.contains("--wdes-accent: #123abc;"));
    assert!(css.contains("--wdes-gap: 12px;"));
    let notes = read("DESIGN.md");
    assert!(notes.contains(&css));
    assert!(notes.contains(system["layout"].as_str().unwrap()));
    assert!(notes.contains(system["notes"]["composition"].as_str().unwrap()));
    assert!(notes.contains("## Görev"));
    run(
        dir,
        &["studio", "--profile", "docs", "--out", "studio"],
        false,
    );
    assert_eq!(files.map(read), originals);
    run(
        dir,
        &["studio", "--accent", "#12345;", "--out", "invalid"],
        false,
    );
    assert!(!dir.join("invalid").exists());
}

const HTML: &str = r#"<!doctype html><html lang="en"><head><title>Preview</title></head>
<body><main><h1>New edition</h1><button data-task>Order</button></main></body></html>"#;

#[test]
fn refine_rejects_tampered_systems_before_writing_or_launching_a_browser() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    fs::write(dir.join("page.html"), HTML).unwrap();
    let output = parsed(dir, &["studio", "--profile", "commerce"]);
    for (pointer, value, error) in [
        ("/tokens/display", "custom", "differs from its recipe"),
        ("/layout", "custom", "differs from its recipe"),
        ("/recipe/profile", "missing", "Unknown profile"),
        ("/recipe/accent", "#12345;", "Expected #RRGGBB"),
        ("/recipe/density", "missing", "Unknown density"),
    ] {
        let mut edited = output["system"].clone();
        *edited.pointer_mut(pointer).unwrap() = json!(value);
        fs::write(dir.join("system.json"), edited.to_string()).unwrap();
        let stderr = run(
            dir,
            &[
                "refine",
                "--page",
                "page.html",
                "--system",
                "system.json",
                "--out",
                "proof",
                "--apply",
            ],
            false,
        );
        assert!(stderr.contains(error), "{stderr}");
        assert!(!dir.join("proof").exists());
        assert_eq!(fs::read_to_string(dir.join("page.html")).unwrap(), HTML);
    }
}

#[test]
#[ignore = "needs Playwright with Chromium"]
fn refine_uses_the_exported_style_with_default_brief_options() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let page = HTML
        .replace(
            "</main>",
            r#"<p style="background:white"><small class="weak">Stock updated</small></p></main>"#,
        )
        .replace("</head>", "<style>.weak {color:#999}</style></head>");
    fs::write(dir.join("page.html"), &page).unwrap();
    let export = parsed(
        dir,
        &[
            "studio",
            "--profile",
            "dashboard",
            "--direction",
            "focus",
            "--density",
            "open",
            "--accent",
            "#126543",
            "--out",
            "studio",
        ],
    );
    let report = parsed(
        dir,
        &[
            "refine",
            "--page",
            "page.html",
            "--system",
            "studio/system.json",
            "--out",
            "proof",
        ],
    );
    let attempts = report["attempts"].as_array().unwrap();
    assert_eq!(attempts[3]["id"], "combined");
    assert_eq!(attempts[3]["alias"], "technical-complete");
    let blind = fs::read_to_string(dir.join("proof/blind.html")).unwrap();
    assert_eq!(blind.matches("<figure>").count(), attempts.len());
    assert!(!blind.contains("technical-complete"));
    let lead = &report["directions"][0];
    assert_eq!(lead["name"], "technical");
    assert_eq!(lead["accent"], "#126543");
    assert_eq!(lead["studioGap"], 24);
    assert_eq!(lead["font"], export["system"]["tokens"]["display"]);
    assert_eq!(lead["radius"], export["system"]["tokens"]["radius"]);
    let css = fs::read_to_string(dir.join("proof/chosen.css")).unwrap();
    assert!(css.contains("--wdes-accent:#126543;"));
    assert!(css.contains("font-weight:650"));
    assert!(css.contains("background-color 140ms"));
    assert!(css.contains("prefers-color-scheme: light"));
    assert!(css.contains("row-gap:24px"));
    assert_eq!(report["applied"], false);
    assert_eq!(fs::read_to_string(dir.join("page.html")).unwrap(), page);
}
