use serde_json::Value;
use std::{
    fs,
    path::Path,
    process::{Command, Output},
};

fn run(dir: &Path, args: &[&str], ok: bool) -> Output {
    let out = Command::new(env!("CARGO_BIN_EXE_wdes-native"))
        .current_dir(dir)
        .args(args)
        .output()
        .unwrap();
    assert_eq!(
        out.status.success(),
        ok,
        "{:?} {}",
        args,
        String::from_utf8_lossy(&out.stderr)
    );
    out
}
fn parsed(dir: &Path, args: &[&str]) -> Value {
    serde_json::from_slice(&run(dir, args, true).stdout).unwrap()
}
const HTML: &str = r#"<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Kitap</title>
<style>button{padding:2px}body{background:white;color:black}</style></head>
<body><main><h1>İlk baskı</h1><p>Koleksiyona katılan yeni kitaplar.</p>
<button type="button" data-task>Seç</button></main></body></html>"#;

#[test]
fn refuses_ambiguous_or_unsafe_edits() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    run(dir, &["identity", "--accent", "#12345;"], false);
    run(
        dir,
        &[
            "refine",
            "--page",
            "../other.html",
            "--apply",
            "--out",
            "trial",
        ],
        false,
    );
    for input in [
        HTML.replace("</head>", ""),
        HTML.replace("</head>", "</head></head>"),
        HTML.replace("</head>", "<!-- wdes-refine-v1 </head>"),
    ] {
        fs::write(dir.join("a.html"), &input).unwrap();
        run(
            dir,
            &["refine", "--page", "a.html", "--apply", "--out", "trial"],
            false,
        );
        run(dir, &["refine", "--page", "a.html", "--undo"], false);
        assert_eq!(fs::read_to_string(dir.join("a.html")).unwrap(), input);
    }
    assert!(!dir.join("trial").exists());
}

#[test]
#[ignore = "needs Node.js"]
fn identity_uses_only_the_current_project_and_honors_explicit_briefs() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    run(
        dir,
        &[
            "preferences",
            "--vote",
            "identity:craft",
            "--vote",
            "wrap:pretty",
        ],
        true,
    );
    let result = parsed(dir, &["identity"]);
    assert_eq!(result["directions"][0]["name"], "craft");
    assert_eq!(result["directions"].as_array().unwrap().len(), 3);
    let result = parsed(
        dir,
        &[
            "identity",
            "--sector",
            "museum",
            "--audience",
            "low vision",
            "--accent",
            "#732213",
        ],
    );
    assert_eq!(result["directions"][0]["name"], "editorial");
    assert_eq!(result["directions"][0]["bodyMin"], 18);
    assert_eq!(result["directions"][0]["accent"], "#732213");
    assert_eq!(
        parsed(
            dir,
            &["identity", "--sector", "museum", "--identity", "utility"]
        )["directions"][0]["name"],
        "utility"
    );
    run(dir, &["preferences", "--reset"], true);
    assert_eq!(
        parsed(dir, &["identity"])["directions"][0]["name"],
        "neutral"
    );
}

#[test]
#[ignore = "needs Node.js"]
fn motion_honors_reduced_motion_and_never_replaces_a_file() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    run(
        dir,
        &["motion", "--motion", "playful", "--out", "new.css"],
        true,
    );
    run(
        dir,
        &["motion", "--motion", "off", "--out", "new.css"],
        false,
    );
    let css = fs::read_to_string(dir.join("new.css")).unwrap();
    for attr in [
        "prefers-reduced-motion:reduce",
        "data-wdes-loading",
        "data-wdes-enter",
        "230ms",
    ] {
        assert!(css.contains(attr));
    }
    assert!(run(dir, &["motion", "--motion", "off"], true)
        .stdout
        .is_empty());
}

#[test]
#[ignore = "needs Playwright with Chromium"]
fn previews_then_confirms_a_finalist_and_undo_preserves_user_changes() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let file = dir.join("a.html");
    fs::write(&file, HTML).unwrap();
    run(dir, &["preferences", "--vote", "wrap:pretty"], true);
    let options = [
        "refine",
        "--page",
        "a.html",
        "--action",
        "[data-task]",
        "--identity",
        "utility",
        "--out",
    ];
    let preview = parsed(dir, &[options.as_slice(), &["trial"]].concat());
    assert_eq!(preview["applied"], false);
    assert!(preview["attempts"].as_array().unwrap().len() >= 5);
    for f in [
        "index.html",
        "blind.html",
        "report.json",
        "chosen.css",
        "0-390.png",
        "3-1280.png",
    ] {
        assert!(dir.join("trial").join(f).is_file());
    }
    assert!(fs::read_to_string(dir.join("trial/chosen.css"))
        .unwrap()
        .contains("text-wrap:pretty"));
    run(
        dir,
        &[options.as_slice(), &["trial", "--apply"]].concat(),
        false,
    );
    assert_eq!(fs::read_to_string(&file).unwrap(), HTML);
    let id = preview["selected"]["id"].as_str().unwrap();
    let report = parsed(
        dir,
        &[options.as_slice(), &["proof", "--apply", "--choose", id]].concat(),
    );
    assert_eq!(report["applied"], true);
    assert_eq!(report["selected"]["id"], id);
    let edited = fs::read_to_string(&file).unwrap();
    for modified in [
        edited.replace("İlk", "Son"),
        edited.replace("text-wrap:pretty", "text-wrap:auto"),
    ] {
        fs::write(&file, &modified).unwrap();
        run(dir, &["refine", "--page", "a.html", "--undo"], false);
        assert_eq!(fs::read_to_string(&file).unwrap(), modified);
    }
    fs::write(&file, edited).unwrap();
    run(dir, &["refine", "--page", "a.html", "--undo"], true);
    assert_eq!(fs::read_to_string(&file).unwrap(), HTML);
}

#[test]
#[ignore = "needs Playwright with Chromium"]
fn short_page_recovers_a_nearby_decision_without_losing_the_illustration() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let fixture = r#"<!doctype html><html lang="en"><head><meta charset="utf-8"><title>First edition</title>
    <style>
    body { margin:0; background:white; color:black; }
    figure { margin:0; } svg { display:block; width:250px; height:220px; }
    button { padding:1rem; } h1 { font-size:36px; }
    @media (max-width: 450px) { main { margin-top:220px; } figure { margin-bottom:270px; } }
    </style></head><body><main>
    <figure><svg viewBox="0 0 250 220" role="img" aria-label="Cover"><circle cx="120" cy="104" r="80"/></svg></figure>
    <section><h1>First edition</h1><p>Limited run, €45.</p><button data-task>Order</button></section>
    </main></body></html>"#;
    fs::write(dir.join("a.html"), fixture).unwrap();
    let r = parsed(
        dir,
        &[
            "refine",
            "--page",
            "a.html",
            "--action",
            "[data-task]",
            "--out",
            "proof",
            "--apply",
        ],
    );
    assert_eq!(r["directions"][0]["name"], "craft");
    assert_eq!(r["applied"], true);
    assert!(
        r["attempts"][0]["checks"][2]["actionBelow"]
            .as_u64()
            .unwrap()
            > 0
    );
    for view in r["selected"]["checks"].as_array().unwrap() {
        assert_eq!(view["actionVisible"], 100);
        assert_eq!(view["media"], 1);
    }
}

#[test]
#[ignore = "needs Playwright with Chromium"]
fn measures_the_requested_action_and_its_context_without_activating_it() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let fixture = r#"<!doctype html><html><head><meta charset="utf-8"><title>Delivery</title>
    <style>body{margin:0;background:white;color:black}main{padding:16px}
    button{background:white;color:black}a{display:inline-block;line-height:24px}
    </style></head><body><main>
    <button type="submit">Other</button>
    <div itemprop="price">€12.50</div>
    <div id="terms">Only available on weekends.</div>
    <select aria-label="Place"><option selected>PrivateChoice9284</option></select>
    <a id="finish" aria-describedby="terms" aria-pressed="false" role="button" href="missing.html">Confirm</a>
    </main></body></html>"#;
    fs::write(dir.join("a.html"), fixture).unwrap();
    let r = parsed(
        dir,
        &[
            "refine",
            "--page",
            "a.html",
            "--action",
            "#finish",
            "--identity",
            "utility",
            "--out",
            "proof",
            "--apply",
        ],
    );
    assert_eq!(r["applied"], true);
    assert_eq!(r["attempts"][0]["checks"][2]["actionTooSmall"], 1);
    for view in r["selected"]["checks"].as_array().unwrap() {
        assert!(view["actionWidth"].as_u64().unwrap() >= 44);
        assert!(view["actionHeight"].as_u64().unwrap() >= 44);
        assert_eq!(view["actionVisible"], 100);
        assert_eq!(view["actionTooSmall"], 0);
        assert_eq!(view["actionOccluded"], 0);
        assert_eq!(view["actionClipped"], 0);
        assert_eq!(view["detailCount"], 3);
        assert_eq!(view["detailVisible"], 3);
    }
    let css = fs::read_to_string(dir.join("proof/chosen.css")).unwrap();
    assert!(!css.contains(":is(a,span)) {display:inline-block}"));
    assert!(css.contains("a:nth-child(5)"));
    assert!(css.contains("aria-pressed=true"));
    assert!(css.contains(":focus-visible"));
    assert!(!r.to_string().contains("PrivateChoice9284"));
    let applied = fs::read_to_string(dir.join("a.html")).unwrap();
    assert!(applied.ends_with(fixture.split_once("</head>").unwrap().1));
}

#[test]
#[ignore = "needs Playwright with Chromium"]
fn preserves_authored_action_backgrounds_and_skips_unstable_paths() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    for (name, extra) in [
        ("gradient", ""),
        (
            "changed",
            r#"<script>if (innerWidth < 600) document.querySelector('main').prepend(document.createElement('button'))</script>"#,
        ),
    ] {
        let page = format!(
            r#"<!doctype html><html><head><title>Order</title>
        <style>button{{background:linear-gradient(white,#eee);color:black}}</style></head>
        <body><main><button id="task">Buy</button></main>{extra}</body></html>"#
        );
        fs::write(dir.join("test.html"), page).unwrap();
        let report = parsed(
            dir,
            &[
                "refine",
                "--page",
                "test.html",
                "--action",
                "#task",
                "--out",
                name,
            ],
        );
        let id = report["attempts"][2]["id"].as_str().unwrap();
        let css = fs::read_to_string(dir.join(name).join(format!("{id}.css"))).unwrap();
        assert!(!css.contains("color:var(--wdes-on-accent)"));
        assert_eq!(css.contains("button:nth-child(1)"), name == "gradient");
    }
}

#[test]
#[ignore = "needs Playwright with Chromium"]
fn rejects_new_container_clipping_and_fixed_overlay_occlusion() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let fixture = r#"<!doctype html><html><head><meta charset="utf-8"><title>Test</title>
    <style>body{margin:0;background:white;color:black}
    button{height:32px;width:150px;display:block;padding:0}
    @media(max-width:360px){main{height:35px;overflow:hidden}}
    @media(min-width:900px){aside{position:fixed;inset:34px 0 0;background:white;z-index:9}}
    </style></head><body><main><button data-task>Save</button></main><aside></aside></body></html>"#;
    fs::write(dir.join("a.html"), fixture).unwrap();
    let r = parsed(dir, &["refine", "--page", "a.html", "--out", "proof"]);
    let combined = r["attempts"]
        .as_array()
        .unwrap()
        .iter()
        .find(|a| a["id"] == "combined")
        .unwrap();
    assert_eq!(combined["checks"][2]["actionClipped"], 1);
    assert!(combined["checks"][1]["actionOccluded"].as_u64().unwrap() > 0);
    for reason in ["320px actionClipped", "1280px actionOccluded"] {
        assert!(combined["rejected"]
            .as_array()
            .unwrap()
            .iter()
            .any(|r| r == reason));
    }
    assert_eq!(r["selected"]["checks"][2]["actionClipped"], 0);
    assert_eq!(r["selected"]["checks"][1]["actionOccluded"], 0);
}
