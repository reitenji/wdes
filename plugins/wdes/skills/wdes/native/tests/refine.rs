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
    let dir = &tmp.path().join("project");
    fs::create_dir(dir).unwrap();
    fs::write(tmp.path().join("other.html"), HTML).unwrap();
    let reject = |args: &[&str], expected: &str| {
        let output = run(dir, args, false);
        assert_eq!(output.status.code(), Some(2));
        let error: Value = serde_json::from_slice(&output.stderr).unwrap();
        assert!(
            error["error"]
                .as_str()
                .is_some_and(|e| e.starts_with(expected)),
            "{args:?}: {error}"
        );
    };
    reject(
        &["identity", "--accent", "#12345;"],
        "Expected a six-digit hex color",
    );
    reject(
        &[
            "refine",
            "--page",
            "../other.html",
            "--apply",
            "--out",
            "trial",
        ],
        "Path outside root",
    );
    let head_error = "Expected one explicit closing head tag";
    for (input, apply_error, undo_error) in [
        (
            HTML.replace("</head>", ""),
            head_error,
            "No WDES refinement to undo",
        ),
        (
            HTML.replace("</head>", "</head></head>"),
            head_error,
            "No WDES refinement to undo",
        ),
        (
            HTML.replace("</head>", "<!-- wdes-refine-v1 </head>"),
            "Undo the current refinement first",
            "Invalid refinement",
        ),
    ] {
        fs::write(dir.join("a.html"), &input).unwrap();
        reject(
            &["refine", "--page", "a.html", "--apply", "--out", "trial"],
            apply_error,
        );
        reject(&["refine", "--page", "a.html", "--undo"], undo_error);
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
    let attempts = preview["attempts"].as_array().unwrap();
    assert_eq!(attempts.len(), 4);
    assert_eq!(attempts[3]["id"], "combined");
    assert_eq!(attempts[3]["alias"], "utility-complete");
    let blind = fs::read_to_string(dir.join("trial/blind.html")).unwrap();
    assert_eq!(blind.matches("<figure>").count(), 4);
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
fn repairs_only_stable_plain_text_and_restores_the_original() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let file = dir.join("a.html");
    let fixture = r#"<!doctype html><html><head><title>Notes</title>
    <style>
    body{background:white;color:black}main{padding:12px}
    small,sup,span,time{color:#947d64;font:14px/1.6 monospace}
    div{padding:5px}.paper{background:#ede3cc}.ink{background:#211e23}
    .gradient{background:linear-gradient(white,#eee)}.fade{opacity:.75}
    .glass{background:rgba(230,220,210,.7)}.overlay{position:relative}
    .overlay i{position:absolute;inset:0;background:#000;pointer-events:none}
    @media(max-width:600px){.mobile{display:none}.variable{background:#ede3cc}}
    </style></head><body><main>
    <div class="paper"><sup>01</sup> First line</div>
    <div class="ink"><time>12 June</time></div>
    <a href="notes.html"><small>Link</small></a><button><small>Action</small></button>
    <div class="error"><small>Required</small></div>
    <div aria-selected="true"><small>Chosen</small></div>
    <div class="gradient"><small>Gradient</small></div>
    <div class="fade"><small>Fade</small></div>
    <div class="glass"><small>Glass</small></div>
    <div class="overlay"><small>Covered</small><i></i></div>
    <div class="variable"><small>Varying paper</small></div>
    <div class="mobile"><small>Sometimes hidden</small></div>
    <div hidden><small>Never visible</small></div>
    <div><span>Wide</span></div>
    <script>if(innerWidth<600)document.querySelector('span').textContent='Narrow'</script>
    </main></body></html>"#;
    fs::write(&file, fixture).unwrap();
    let r = parsed(
        dir,
        &[
            "refine", "--page", "a.html", "--out", "proof", "--choose", "contrast", "--apply",
        ],
    );
    assert_eq!(r["applied"], true);
    assert_eq!(r["selected"]["id"], "contrast");
    let css = fs::read_to_string(dir.join("proof/chosen.css")).unwrap();
    assert_eq!(css.matches("color:").count(), 2, "{css}");
    assert!(css.contains("sup:nth-child(1) { color:rgb(117, 99, 79) }"));
    assert!(css.contains("time:nth-child(1)"));
    assert!(!r.to_string().contains("Varying paper"));
    for i in 0..4 {
        let before = &r["attempts"][0]["checks"][i];
        let after = &r["selected"]["checks"][i];
        assert_eq!(
            before["lowContrast"].as_u64().unwrap(),
            after["lowContrast"].as_u64().unwrap() + 2
        );
        assert_eq!(after["visibleText"], before["visibleText"]);
    }
    run(dir, &["refine", "--page", "a.html", "--undo"], true);
    assert_eq!(fs::read_to_string(file).unwrap(), fixture);
}

#[test]
#[ignore = "needs Playwright with Chromium"]
fn contrast_requires_a_measured_improvement_at_every_width() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let fixture = r#"<!doctype html><html><head><title>Issue</title>
    <style>body{background:white}small{color:#999}
    @media(max-width:360px){small{color:#999!important}}</style></head>
    <body><main><small>Issue number</small></main></body></html>"#;
    fs::write(dir.join("a.html"), fixture).unwrap();
    let r = parsed(dir, &["refine", "--page", "a.html", "--out", "proof"]);
    let trial = r["attempts"]
        .as_array()
        .unwrap()
        .iter()
        .find(|row| row["id"] == "contrast")
        .unwrap();
    assert_eq!(trial["checks"][0]["lowContrast"], 0);
    assert_eq!(trial["checks"][2]["lowContrast"], 1);
    assert_eq!(trial["rejected"][0], "320px contrast repair unconfirmed");
    assert!(r["finalists"]
        .as_array()
        .unwrap()
        .iter()
        .all(|id| id != "contrast"));
    assert_eq!(fs::read_to_string(dir.join("a.html")).unwrap(), fixture);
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

#[test]
#[ignore = "needs Playwright with Chromium"]
fn keeps_visible_details_distinct_when_the_count_is_unchanged() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let fixture = r#"<!doctype html><style>
      body { margin:0; background:white }
      button { width:150px; height:60px }
      output { position:absolute; left:10px }
      #price { top:calc(100px + var(--wdes-radius, 0px) * 200) }
      #other { top:calc(1300px - var(--wdes-radius, 0px) * 200) }
    </style><main><button data-task>Pay</button>
    <output id="price">PrivatePrice9284</output><output id="other">Other</output></main>"#;
    fs::write(dir.join("a.html"), fixture).unwrap();
    let r = parsed(
        dir,
        &[
            "refine",
            "--page",
            "a.html",
            "--identity",
            "utility",
            "--out",
            "proof",
        ],
    );
    let original = &r["attempts"][0];
    let trial = &r["attempts"][1];
    for i in 0..4 {
        for row in [original, trial] {
            assert_eq!(row["checks"][i]["detailCount"], 2);
            assert_eq!(row["checks"][i]["detailVisible"], 1);
        }
    }
    assert!(trial["rejected"]
        .as_array()
        .unwrap()
        .iter()
        .any(|reason| reason == "390px lost decision detail"));
    assert!(!r.to_string().contains("PrivatePrice9284"));
    assert_eq!(r["eligible"], false);
}

#[test]
#[ignore = "needs Playwright with Chromium"]
fn contrast_follows_application_theme_changes() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let fixture = r#"<!doctype html><html><head><style>
      body { background:white; color:#999; margin:0 }
      main { padding:16px }
      p { margin:0 }
      [data-wdes-theme=dark] body, [data-theme=dark], .dark {
        background:#16181c; color:#f5f4ee
      }
    </style></head><body><main><p>Caption</p></main></body></html>"#;
    fs::write(dir.join("a.html"), fixture).unwrap();
    let r = parsed(
        dir,
        &[
            "refine", "--page", "a.html", "--out", "proof", "--choose", "contrast", "--apply",
        ],
    );
    assert_eq!(r["applied"], true);
    let output = Command::new("node")
        .arg("tests/refine-theme.cjs")
        .arg(dir.join("a.html"))
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
}

#[test]
#[ignore = "needs Playwright with Chromium"]
fn refine_scope_skips_dark_and_unknown_themes_without_losing_light_repairs() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let fixture = r#"<!doctype html><head><style>
      body { background:white; color:#999 }
      main { padding:12px }
    </style></head><body><main><p>Caption</p><div class="dark"><p>Night</p></div>
    <div data-theme="corporate"><p>Other</p></div></main></body>"#;
    fs::write(dir.join("a.html"), fixture).unwrap();
    let r = parsed(
        dir,
        &[
            "refine", "--page", "a.html", "--out", "proof", "--choose", "contrast",
        ],
    );
    for i in 0..4 {
        assert_eq!(r["attempts"][0]["checks"][i]["lowContrast"], 3);
        assert_eq!(r["selected"]["checks"][i]["lowContrast"], 2);
    }
    let css = fs::read_to_string(dir.join("proof/chosen.css")).unwrap();
    assert_eq!(css.matches("color:").count(), 1);
}

#[test]
#[ignore = "needs Playwright with Chromium"]
fn refine_scope_measures_the_default_canvas_but_skips_uncertain_surfaces() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let fixture = r#"<!doctype html><head><style>
      main { padding:12px; color:#bbb }
      div { background:linear-gradient(white,#eee) }
    </style></head><body><main><p>Caption</p><div>Gradient</div></main></body>"#;
    fs::write(dir.join("a.html"), fixture).unwrap();
    let r = parsed(dir, &["refine", "--page", "a.html", "--out", "proof"]);
    for i in 0..4 {
        let before = &r["attempts"][0]["checks"][i];
        assert_eq!(before["lowContrast"], 1);
        assert_eq!(before["contrastUnmeasured"], 1);
        assert_eq!(r["selected"]["checks"][i]["lowContrast"], 0);
    }
}

#[test]
#[ignore = "needs Playwright with Chromium"]
fn refine_scope_verifies_shifted_facts_and_resolves_the_alias_to_one_css_file() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let fixture = HTML.replace(
        "</main>",
        r#"<output>PrivatePrice9284</output></main>
        <script>if(document.querySelector("style[data-wdes-refine]"))
          document.querySelector("output").before(document.createElement("i"))</script>"#,
    );
    fs::write(dir.join("a.html"), fixture).unwrap();
    let r = parsed(
        dir,
        &[
            "refine",
            "--page",
            "a.html",
            "--out",
            "proof",
            "--identity",
            "utility",
            "--choose",
            "utility-complete",
            "--apply",
        ],
    );
    assert_eq!(r["applied"], true);
    assert_eq!(r["selected"]["checks"][0]["detailVisible"], 2);
    let candidate = r["attempts"]
        .as_array()
        .unwrap()
        .iter()
        .find(|attempt| attempt["alias"] == "utility-complete")
        .unwrap();
    let id = candidate["id"].as_str().unwrap();
    assert_eq!(id, "combined");
    assert!(r["finalists"].as_array().unwrap().iter().any(|f| f == id));
    assert_eq!(
        fs::read(dir.join(format!("proof/{id}.css"))).unwrap(),
        fs::read(dir.join("proof/chosen.css")).unwrap()
    );
    assert!(!dir.join("proof/utility-complete.css").exists());
    for name in ["report.json", "index.html", "blind.html"] {
        let text = fs::read_to_string(dir.join("proof").join(name)).unwrap();
        assert!(!text.contains("PrivatePrice9284") && !text.contains("verifyDetails"));
    }
}

#[test]
#[ignore = "needs Playwright with Chromium"]
fn refine_scope_rejects_changed_facts_even_when_node_numbers_match() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let fixture = HTML.replace(
        "</main>",
        r#"<output>PrivatePrice9284</output></main>
        <script>if(document.querySelector("style[data-wdes-refine]"))
          document.querySelector("output").textContent = "PrivatePrice9285"</script>"#,
    );
    fs::write(dir.join("a.html"), &fixture).unwrap();
    let r = run(
        dir,
        &["refine", "--page", "a.html", "--out", "proof", "--apply"],
        false,
    );
    let message = String::from_utf8_lossy(&r.stderr);
    assert!(message.contains("Original restored") && !message.contains("PrivatePrice"));
    assert_eq!(fs::read_to_string(dir.join("a.html")).unwrap(), fixture);
}

#[test]
#[ignore = "needs Playwright with Chromium"]
fn refine_scope_stops_on_reload_with_an_actionable_error() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let fixture = HTML.replace(
        "</body>",
        r#"<script>new MutationObserver(() => {
          if(document.querySelector("style:not(:first-of-type)") && !sessionStorage.once) {
            sessionStorage.once = "1"; location.reload();
          }
        }).observe(document.head, {childList:true})</script></body>"#,
    );
    fs::write(dir.join("a.html"), &fixture).unwrap();
    let r = run(
        dir,
        &["refine", "--page", "a.html", "--out", "proof", "--apply"],
        false,
    );
    let message = String::from_utf8_lossy(&r.stderr);
    assert!(
        message.contains("reload") && message.contains("retry"),
        "{message}"
    );
    assert_eq!(fs::read_to_string(dir.join("a.html")).unwrap(), fixture);
    assert!(!dir.join("proof/report.json").exists());
}

#[cfg(unix)]
#[test]
#[ignore = "needs Playwright with Chromium"]
fn refine_scope_allows_local_files_and_blocks_parent_and_symlink_escapes() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path().join("project");
    fs::create_dir(&dir).unwrap();
    fs::write(tmp.path().join("outside.css"), "p{font-size:8px}").unwrap();
    std::os::unix::fs::symlink("../outside.css", dir.join("link.css")).unwrap();
    fs::write(dir.join("local.css"), "h1{font-size:31px}").unwrap();
    let fixture = HTML.replace(
        "</head>",
        r#"<link rel="stylesheet" href="local.css"><link rel="stylesheet" href="../outside.css">
        <link rel="stylesheet" href="link.css"></head>"#,
    );
    fs::write(dir.join("a.html"), fixture).unwrap();
    let r = parsed(&dir, &["refine", "--page", "a.html", "--out", "proof"]);
    for view in r["attempts"][0]["checks"].as_array().unwrap() {
        assert_eq!(view["heading"], 31);
        assert_eq!(view["small"], 0);
    }
}

#[test]
#[ignore = "needs Playwright with Chromium"]
fn refine_scope_uses_the_settled_document_after_an_initial_reload() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let fixture = HTML.replace(
        "</body>",
        r#"<script>
          if(!sessionStorage.once) {
            sessionStorage.once = "1";
            // Simulate slow startup in the last viewport. The network can be
            // idle for 500 ms before the page even schedules its first reload.
            if (innerWidth === 768) {
              const until = performance.now() + 700;
              while (performance.now() < until) {}
            }
            setTimeout(() => location.reload(), 175);
          } else {
            document.querySelector('main').insertAdjacentHTML('beforeend', '<output>Price</output>');
          }
        </script></body>"#,
    );
    fs::write(dir.join("a.html"), fixture).unwrap();
    let r = parsed(dir, &["refine", "--page", "a.html", "--out", "proof"]);
    for view in r["attempts"][0]["checks"].as_array().unwrap() {
        assert_eq!(view["detailVisible"], 2);
    }
}

#[test]
#[ignore = "needs Playwright with Chromium"]
fn refine_review_routes_the_first_popup_request_within_the_project() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path().join("project");
    fs::create_dir(&dir).unwrap();
    fs::write(
        dir.join("local.html"),
        "<script>opener.postMessage('local','*');close()</script>",
    )
    .unwrap();
    fs::write(
        tmp.path().join("outside.html"),
        "<script>opener.postMessage('outside','*');close()</script>",
    )
    .unwrap();
    let fixture = HTML.replace(
        "</body>",
        r#"<script>if(innerWidth===390) {
          addEventListener('message', e => {
            if(e.data==='local') document.querySelector('h1').style.fontSize='31px';
            if(e.data==='outside') document.querySelector('p').style.fontSize='8px';
          });
          open('local.html'); open('../outside.html');
        }</script></body>"#,
    );
    fs::write(dir.join("a.html"), fixture).unwrap();
    let r = parsed(&dir, &["refine", "--page", "a.html", "--out", "proof"]);
    let view = &r["attempts"][0]["checks"][0];
    assert_eq!(view["heading"], 31);
    assert_eq!(view["small"], 0);
}

#[test]
#[ignore = "needs Playwright with Chromium"]
fn refine_review_rejects_changed_input_facts_without_disclosing_values() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let fixture = HTML.replace(
        "</main>",
        r#"<input data-wdes-price value="PrivatePrice9284"></main>
        <script>if(document.querySelector("style[data-wdes-refine]"))
          document.querySelector("input").value = "PrivatePrice9285"</script>"#,
    );
    fs::write(dir.join("a.html"), &fixture).unwrap();
    let r = run(
        dir,
        &["refine", "--page", "a.html", "--out", "proof", "--apply"],
        false,
    );
    let message = String::from_utf8_lossy(&r.stderr);
    assert!(message.contains("Original restored") && !message.contains("PrivatePrice"));
    assert_eq!(fs::read_to_string(dir.join("a.html")).unwrap(), fixture);
}
