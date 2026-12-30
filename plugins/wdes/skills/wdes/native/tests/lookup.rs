use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Output};

use serde_json::{json, Value};
use tempfile::{tempdir, TempDir};

const WDES: &str = env!("CARGO_BIN_EXE_wdes-native");

fn git(project: &Path, arguments: &[&str]) {
    let output = Command::new("git")
        .current_dir(project)
        .args(arguments)
        .output()
        .unwrap();
    assert!(output.status.success(), "{output:?}");
}

fn checkout() -> (TempDir, PathBuf) {
    let temp = tempdir().unwrap();
    let project = temp.path().join("project");
    fs::create_dir(&project).unwrap();
    git(&project, &["init", "-q"]);
    (temp, project)
}

fn write(root: &Path, relative: &str, contents: &str) {
    let file = root.join(relative);
    fs::create_dir_all(file.parent().unwrap()).unwrap();
    fs::write(file, contents).unwrap();
}

fn inventory(project: &Path) -> Output {
    Command::new(WDES)
        .arg("inventory")
        .arg(project)
        .output()
        .unwrap()
}

fn inventory_error(project: &Path, reason: &str) {
    let output = inventory(project);
    assert_eq!(output.status.code(), Some(2), "{output:?}");
    assert!(output.stdout.is_empty());
    let error: Value = serde_json::from_slice(&output.stderr).unwrap();
    assert_eq!(error["decision"], "insufficient_evidence");
    assert!(error["error"].as_str().unwrap().contains(reason), "{error}");
}

#[test]
fn inventory_tracks_git_scope_sorted_packages_and_candidate_limits() {
    let (_temp, project) = checkout();
    write(&project, ".gitignore", "ignored/\ntracked/\n");
    write(&project, "tracked/routes/home.js", "");
    git(&project, &["add", "-f", "tracked/routes/home.js"]);
    write(&project, "ignored/routes/unused.js", "");
    write(&project, "node_modules/irrelevant/package.json", "invalid");
    let manifest = json!({
        "dependencies":{"z":"1","b":"1"}, "devDependencies":{"a":"1","z":"2"},
        "scripts":{"test":"test","build":"build"}
    });
    write(
        &project,
        "packages/ürün/package.json",
        &manifest.to_string(),
    );
    let paths: Vec<_> = (0..65)
        .map(|i| format!("src/components/THEME-{i:02}.spec.ts"))
        .collect();
    for path in paths.iter().rev() {
        write(&project, path, "");
    }
    write(&project, "docs/PROJECT_PROFILE.md", "");
    write(&project, "src/ui/renk.ts", "");
    let output = inventory(&project);
    assert!(output.status.success(), "{output:?}");
    let result: Value = serde_json::from_slice(&output.stdout).unwrap();
    assert_eq!(
        result["packages"],
        json!({
            "packages/ürün/package.json":{"dependencies":["a","b","z"],"scripts":["build","test"]}
        })
    );
    for category in ["tokens", "components", "tests"] {
        assert_eq!(result["candidates"][category], json!(&paths[..60]));
    }
    assert_eq!(
        result["candidates"]["routing"],
        json!(["tracked/routes/home.js"])
    );
    assert_eq!(
        result["candidates"]["instructions"],
        json!(["docs/PROJECT_PROFILE.md"])
    );
}

#[test]
fn inventory_includes_root_candidates_and_skips_dependency_trees() {
    let (_temp, project) = checkout();
    for name in [
        "ui/Button.tsx",
        "tests/smoke.ts",
        "page.tsx",
        "node_modules/lib/tests/other.ts",
    ] {
        write(&project, name, "");
    }
    let data: Value = serde_json::from_slice(&inventory(&project).stdout).unwrap();
    assert_eq!(data["candidates"]["components"], json!(["ui/Button.tsx"]));
    assert_eq!(data["candidates"]["tests"], json!(["tests/smoke.ts"]));
    assert_eq!(data["candidates"]["routing"], json!(["page.tsx"]));
}

#[test]
fn inventory_rejects_string_fields_instead_of_listing_characters() {
    let (_temp, project) = checkout();
    for field in ["dependencies", "devDependencies", "scripts"] {
        write(
            &project,
            "package.json",
            &json!({field: "react"}).to_string(),
        );
        inventory_error(&project, field);
    }
}

#[test]
fn duplicate_keys_in_nested_manifest_fields_are_rejected() {
    let (_temp, project) = checkout();
    write(
        &project,
        "package.json",
        r#"{"metadata":[{"inner":{"name":0,"name":1}}]}"#,
    );
    inventory_error(&project, "Duplicate JSON key: name");
}

#[test]
fn inventory_rejects_a_non_checkout_and_a_missing_tracked_manifest() {
    let (temp, project) = checkout();
    inventory_error(temp.path(), "Inventory needs a Git checkout");
    write(&project, "package.json", "{}");
    git(&project, &["add", "package.json"]);
    fs::remove_file(project.join("package.json")).unwrap();
    inventory_error(&project, "package.json");
}

#[test]
#[cfg(unix)]
fn manifest_symlink_cannot_escape_the_project() {
    let (temp, project) = checkout();
    let outside = temp.path().join("outside.json");
    fs::write(&outside, "{}").unwrap();
    std::os::unix::fs::symlink(&outside, project.join("package.json")).unwrap();
    inventory_error(&project, "Path outside root: package.json");
}

#[test]
#[cfg(windows)]
fn tracked_manifest_cannot_escape_through_a_directory_junction() {
    let (temp, project) = checkout();
    write(&project, "linked/package.json", "{}");
    git(&project, &["add", "linked/package.json"]);
    fs::rename(project.join("linked"), temp.path().join("outside")).unwrap();
    // A directory junction exercises the same boundary without symlink privileges.
    let result = Command::new("cmd.exe")
        .current_dir(&project)
        .args(["/d", "/c", "mklink", "/J", "linked", r"..\outside"])
        .output()
        .unwrap();
    assert!(result.status.success(), "{result:?}");
    inventory_error(&project, "Path outside root: linked/package.json");
}

fn rules(arguments: &[&str], expected: i32) -> Output {
    let output = Command::new(WDES)
        .arg("rules")
        .args(arguments)
        .output()
        .unwrap();
    assert_eq!(
        output.status.code(),
        Some(expected),
        "{arguments:?}: {output:?}"
    );
    output
}

#[test]
fn catalog_search_filters_case_folding_and_output() {
    let validated = rules(&["validate"], 0);
    assert!(String::from_utf8(validated.stdout)
        .unwrap()
        .starts_with("Valid catalog:"));
    let result = rules(&["list", "--json"], 0);
    let catalog: Vec<Value> = serde_json::from_slice(&result.stdout).unwrap();
    assert_eq!(catalog.len(), 96);
    for entry in &catalog {
        for key in ["method", "meets", "misses"] {
            assert!(
                entry[key].as_str().is_some_and(|v| !v.is_empty()),
                "{entry}"
            );
        }
    }
    assert_eq!(catalog.first().unwrap()["id"], "GOV-001");
    assert_eq!(catalog.last().unwrap()["id"], "PERF-009");
    let output = rules(&["list", "--level", "MUST NOT", "--category", "eng"], 0);
    let text = String::from_utf8(output.stdout).unwrap();
    let hits: Vec<_> = text
        .lines()
        .filter(|line| line.starts_with("ENG-"))
        .collect();
    assert_eq!(hits.len(), 2);
    assert!(hits[0].starts_with("ENG-003 [MUST NOT]"));
    assert!(hits[1].starts_with("ENG-013 [MUST NOT]"));
    let output = rules(&["show", "a11y-003"], 0);
    let text = String::from_utf8(output.stdout).unwrap();
    assert!(text.starts_with("A11Y-003 [MUST]"));
    assert!(text.contains("  Verify: ") && text.contains("  Basis: "));
    assert!(text.contains("(ACCESSIBILITY.md:9)"));
    for (query, id) in [
        (
            vec!["search", "WCAG CONTRAST", "--category=A11Y", "--json"],
            "A11Y-003",
        ),
        (vec!["search", "eﬃcient", "--json"], "UX-018"),
        (
            vec![
                "search",
                "detail",
                "--category",
                "UX",
                "--level",
                "SHOULD",
                "--json",
            ],
            "UX-010",
        ),
    ] {
        let output = rules(&query, 0);
        let hits: Vec<Value> = serde_json::from_slice(&output.stdout).unwrap();
        assert_eq!(hits.len(), 1);
        assert_eq!(
            &hits[0],
            catalog.iter().find(|rule| rule["id"] == id).unwrap()
        );
    }
    let missing = rules(&["search", "no such catalog entry", "--json"], 1);
    assert_eq!(
        serde_json::from_slice::<Value>(&missing.stdout).unwrap(),
        json!([])
    );
    assert!(missing.stderr.is_empty());
    let missing = rules(&["show", "ABSENT-999"], 1);
    assert!(missing.stdout.is_empty());
    assert_eq!(
        String::from_utf8(missing.stderr).unwrap().trim(),
        "No matching rules."
    );
}

#[test]
fn invalid_catalog_arguments_have_a_usage_error() {
    for arguments in [
        vec!["show"],
        vec!["list", "--level", "NONE"],
        vec!["validate", "--json"],
    ] {
        let output = rules(&arguments, 2);
        assert!(!output.stderr.is_empty());
    }
}
