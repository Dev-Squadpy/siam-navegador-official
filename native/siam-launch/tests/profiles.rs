use serde_json::{json, Value};
use std::{fs, process::Command};

#[test]
fn profile_metadata_only() {
    let base = std::env::temp_dir().join(format!("siam profiles {}", std::process::id()));
    let id = "12345678-1234-4123-8123-123456789abc";
    fs::create_dir(&base).unwrap();
    let dir = base.join("identities").join(id);
    fs::create_dir_all(&dir).unwrap();
    let meta = dir.join("identity.json");
    fs::write(
        &meta,
        json!({"name":"Música","theme":"paper","id":id,"private":"hidden"}).to_string(),
    )
    .unwrap();
    let list = || {
        Command::new(env!("CARGO_BIN_EXE_siam-launch"))
            .arg("--list-profiles")
            .arg(format!("--data-dir={}", base.display()))
            .output()
            .unwrap()
    };
    let out = list();
    assert!(
        out.status.success(),
        "{}",
        String::from_utf8_lossy(&out.stderr)
    );
    let rows: Value = serde_json::from_slice(&out.stdout).unwrap();
    assert_eq!(rows[1], json!({"name":"Música","theme":"paper","id":id}));
    fs::write(
        &meta,
        json!({"name":"Música","theme":"paper","id":"default"}).to_string(),
    )
    .unwrap();
    assert!(!list().status.success());
    fs::remove_dir_all(&base).unwrap();
}
