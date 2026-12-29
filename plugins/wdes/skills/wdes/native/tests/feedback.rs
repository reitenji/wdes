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

fn multi_ballot(order: &[usize], id: char) -> Value {
    let sources: Vec<Value> = (1..=order.len())
        .map(|i| {
            json!({
                "label": format!("Choice {i}"), "source": i,
                "fingerprint": i.to_string().repeat(64)
            })
        })
        .collect();
    let views = json!([{"width":320,"height":700}]);
    let contract = json!({"sources":sources,"viewports":views,"firstScreen":true});
    let mut mapping = json!({});
    for (slot, index) in ["A", "B", "C", "D"].into_iter().zip(order) {
        mapping[slot] = sources[index - 1].clone();
    }
    json!({"schema":"wdes.blind.v2","reportId":digest(&serde_json::to_vec(&contract).unwrap()),
        "receiptId":id.to_string().repeat(32),"firstScreen":true,"mapping":mapping,"viewports":views,
        "blind":{"typography":"C","character":"tie","clarity":"skip","overall":"A"},
        "afterReveal":null})
}

#[test]
fn groups_multiple_orders_by_source_and_keeps_position_counts() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    for (file, order, id) in [
        ("x", [3, 1, 2], 'd'),
        ("y", [1, 2, 3], 'e'),
        ("z", [2, 3, 1], 'f'),
    ] {
        let mut receipt = multi_ballot(&order, id);
        if file == "y" {
            receipt["blind"]["overall"] = json!("C");
            receipt["afterReveal"] =
                json!({"typography":"A","character":"tie","clarity":"C","overall":"B"});
        }
        fs::write(dir.join(file), receipt.to_string()).unwrap();
    }
    let out = run(dir, &["x", "y", "z", "x", "--out", "report.html"]);
    assert!(out.status.success(), "{out:?}");
    let result: Value = serde_json::from_slice(&out.stdout).unwrap();
    assert_eq!(result["schema"], "wdes.feedback.v2");
    assert_eq!(result["firstScreen"], true);
    assert_eq!(result["duplicatesIgnored"], 1);
    assert_eq!(result["blind"]["receipts"], 3);
    assert_eq!(result["blind"]["overall"]["bySource"], json!([0, 1, 2]));
    assert_eq!(result["blind"]["overall"]["byPosition"], json!([2, 0, 1]));
    assert_eq!(result["blind"]["typography"]["bySource"], json!([1, 1, 1]));
    assert_eq!(result["blind"]["character"]["ties"], 3);
    assert_eq!(result["blind"]["clarity"]["skipped"], 3);
    assert_eq!(result["afterReveal"]["receipts"], 1);
    assert_eq!(
        result["afterReveal"]["overall"]["bySource"],
        json!([0, 1, 0])
    );
    assert_eq!(
        result["presentations"],
        json!([
            {"order":[1,2,3],"receipts":1},{"order":[2,3,1],"receipts":1},{"order":[3,1,2],"receipts":1}
        ])
    );
    assert!(result.get("source1OnLeft").is_none());
}

#[test]
fn counts_d_independent_of_key_order_and_omits_receipt_ids() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let mut record = multi_ballot(&[4, 3, 1, 2], 'e');
    let mapping = record["mapping"].as_object_mut().unwrap();
    let first = mapping.remove("A").unwrap();
    mapping.insert("A".into(), first);
    record["blind"]["overall"] = json!("D");
    fs::write(dir.join("votes"), record.to_string()).unwrap();
    let out = run(dir, &["votes", "--lang", "tr", "--out", "report.html"]);
    assert!(out.status.success(), "{out:?}");
    let report: Value = serde_json::from_slice(&out.stdout).unwrap();
    assert_eq!(report["presentations"][0]["order"], json!([4, 3, 1, 2]));
    assert_eq!(report["blind"]["overall"]["bySource"], json!([0, 1, 0, 0]));
    assert_eq!(
        report["blind"]["overall"]["byPosition"],
        json!([0, 0, 0, 1])
    );
    let html = fs::read_to_string(dir.join("report.html")).unwrap();
    assert!(html.contains("<html lang=\"tr\">"));
    let id = record["receiptId"].as_str().unwrap();
    assert!(!report.to_string().contains(id) && !html.contains(id));
}

#[test]
fn rejects_non_permutations_unknown_positions_and_inconsistent_export_formats() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = tmp.path();
    let good = multi_ballot(&[2, 3, 1], 'a');
    let fail = |invalid: Value| {
        fs::write(dir.join("bad"), invalid.to_string()).unwrap();
        assert!(
            !run(dir, &["bad", "--out", "unexpected.html"])
                .status
                .success(),
            "{invalid}"
        );
        assert!(!dir.join("unexpected.html").exists());
    };
    for (path, value) in [
        ("/mapping/C/source", json!(3)),
        ("/mapping/C/label", json!("Choice 2")),
        ("/schema", json!("wdes.blind.v1")),
        ("/firstScreen", json!(false)),
        ("/firstScreen", Value::Null),
        ("/blind", json!(["A", "B", "C", "skip"])),
        ("/blind/overall", json!({"A":null})),
        ("/blind/character", json!("D")),
        (
            "/afterReveal",
            json!({"typography":"A","character":"B","clarity":"C","overall":"D"}),
        ),
    ] {
        let mut bad = good.clone();
        *bad.pointer_mut(path).unwrap() = value;
        fail(bad);
    }
    let mut bad = good.clone();
    let source = bad["mapping"].as_object_mut().unwrap().remove("B").unwrap();
    bad["mapping"]["D"] = source;
    fail(bad);
    let mut legacy = ballot("First", false);
    legacy.as_object_mut().unwrap().remove("afterReveal");
    fs::write(dir.join("old"), legacy.to_string()).unwrap();
    assert!(run(dir, &["old"]).status.success());
    legacy["firstScreen"] = Value::Null;
    fail(legacy.clone());
    legacy.as_object_mut().unwrap().remove("firstScreen");
    legacy["blind"]["clarity"] = json!("C");
    fail(legacy);
    let repeated_key = good.to_string().replace(
        "\"mapping\":{",
        &format!("\"mapping\":{{\"C\":{},", good["mapping"]["C"]),
    );
    fs::write(dir.join("bad"), repeated_key).unwrap();
    assert!(!run(dir, &["bad"]).status.success());
}
