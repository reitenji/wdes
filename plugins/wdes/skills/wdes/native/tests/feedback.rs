use serde_json::{json, Value};
use std::{
    fs,
    path::Path,
    process::{Command, Output},
};
use wdes_native::util::digest;

fn ballot(first: &str, flipped: bool) -> Value {
    let a = json!({"label":first,"source":1,"fingerprint":"a".repeat(64)});
    let b = json!({"label":"İkinci","source":2,"fingerprint":"b".repeat(64)});
    let views = json!([{"width":390,"height":844}]);
    let contract = json!({"sources":[a,b],"viewports":views});
    let id = digest(&serde_json::to_vec(&contract).unwrap());
    let mapping = if flipped {
        json!({"A":b,"B":a})
    } else {
        json!({"A":a,"B":b})
    };
    json!({"schema":"wdes.blind.v1","reportId":id,"receiptId":if flipped{"7".repeat(32)}else{"2".repeat(32)},
        "mapping":mapping,"viewports":views,"blind":{"typography":"A","character":"B","clarity":"tie","overall":if flipped{"B"}else{"A"}},
        "afterReveal":null})
}
fn run(dir: &Path, args: &[&str]) -> Output {
    Command::new(env!("CARGO_BIN_EXE_wdes-native"))
        .current_dir(dir)
        .arg("feedback")
        .args(args)
        .output()
        .unwrap()
}
#[test]
fn maps_positions_keeps_reveal_separate_and_escapes_html() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let label = "Yağmur </script><script>alert(1)</script>";
    let a = ballot(label, false);
    let mut b = ballot(label, true);
    b["afterReveal"] = json!({"typography":"skip","character":"skip","clarity":"B","overall":"A"});
    fs::write(dir.join("a.json"), a.to_string()).unwrap();
    fs::write(dir.join("b.json"), b.to_string()).unwrap();
    let args = ["a.json", "b.json", "a.json", "--out", "result.html"];
    let out = run(dir, &args);
    assert!(out.status.success(), "{:?}", out.stderr);
    let v: Value = serde_json::from_slice(&out.stdout).unwrap();
    assert_eq!(v["duplicatesIgnored"], 1);
    assert_eq!(v["source1OnLeft"], 1);
    assert_eq!(v["source2OnLeft"], 1);
    assert_eq!(v["blind"]["receipts"], 2);
    assert_eq!(
        v["blind"]["overall"],
        json!({"source1":2,"source2":0,"left":1,"right":1,"ties":0,"skipped":0})
    );
    assert_eq!(v["blind"]["clarity"]["ties"], 2);
    assert_eq!(v["blind"]["typography"]["source1"], 1);
    assert_eq!(v["afterReveal"]["receipts"], 1);
    assert_eq!(v["afterReveal"]["overall"]["source2"], 1);
    assert_eq!(v["afterReveal"]["character"]["skipped"], 1);
    let html = fs::read_to_string(dir.join("result.html")).unwrap();
    assert!(!html.contains(label));
    assert!(html.contains("Yağmur \\u003c/script>"));
    assert!(!run(dir, &args).status.success());
    assert_eq!(fs::read_to_string(dir.join("result.html")).unwrap(), html);
}
#[test]
fn rejects_conflicts_different_comparisons_and_malformed_records() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let a = ballot("First", false);
    fs::write(dir.join("a.json"), a.to_string()).unwrap();
    let mut other = a.clone();
    other["blind"]["overall"] = json!("tie");
    for bad in [other, ballot("Other", true)] {
        fs::write(dir.join("b.json"), bad.to_string()).unwrap();
        assert!(!run(dir, &["a.json", "b.json", "--out", "out.html"])
            .status
            .success());
    }
    for (path, value) in [
        ("/blind/overall", json!("both")),
        ("/viewports/0/width", json!(392)),
        ("/mapping/B/source", json!(1)),
        ("/mapping/A/fingerprint", json!("g".repeat(64))),
        ("/schema", json!("unknown")),
        ("/receiptId", json!("short")),
    ] {
        let mut bad = a.clone();
        *bad.pointer_mut(path).unwrap() = value;
        fs::write(dir.join("b.json"), bad.to_string()).unwrap();
        assert!(
            !run(dir, &["b.json", "--out", "out.html"]).status.success(),
            "{path}"
        );
    }
    assert!(!dir.join("out.html").exists());
}
