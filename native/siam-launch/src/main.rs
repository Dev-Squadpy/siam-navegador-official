#![forbid(unsafe_code)]
use serde_json::{json, Value};
use std::{
    env, fs,
    io::{self, Read},
    path::{Path, PathBuf},
    process::{Command, ExitCode},
};
use url::Url;
type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;

fn valid_id(id: &str) -> bool {
    id.len() == 36
        && id.bytes().enumerate().all(|(i, b)| {
            if matches!(i, 8 | 13 | 18 | 23) {
                b == b'-'
            } else {
                b.is_ascii_digit() || (b'a'..=b'f').contains(&b)
            }
        })
}
fn identity(base: &Path, id: &str) -> Result<Value> {
    if id == "default" {
        return Ok(json!({"id":"default","name":"Principal","theme":"dusk"}));
    }
    if !valid_id(id) {
        return Err("Perfil inválido".into());
    }
    let root = base.canonicalize()?;
    let expected = root.join("identities").join(id);
    let meta = expected.join("identity.json");
    if meta.canonicalize()? != meta {
        return Err("No se admiten enlaces de perfil".into());
    }
    let mut contents = String::new();
    fs::File::open(meta)?
        .take(65537)
        .read_to_string(&mut contents)?;
    if contents.len() > 65536 {
        return Err("Metadatos demasiado grandes".into());
    }
    let v: Value = serde_json::from_str(&contents)?;
    let name = v["name"].as_str().ok_or("Nombre inválido")?;
    if v["id"] != id
        || name.trim().is_empty()
        || name.encode_utf16().count() > 80
        || !matches!(
            v["theme"].as_str(),
            Some("paper" | "dusk" | "forest" | "sand")
        )
    {
        return Err("Metadatos de identidad inválidos".into());
    }
    Ok(json!({"id":id,"name":name,"theme":v["theme"]}))
}
fn list(base: &Path) -> Result<Vec<Value>> {
    let mut rows = vec![identity(base, "default")?];
    let dir = base.join("identities");
    let entries = match fs::read_dir(&dir) {
        Ok(entries) => entries,
        Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(rows),
        Err(e) => return Err(e.into()),
    };
    if dir.canonicalize()? != base.canonicalize()?.join("identities") {
        return Err("Directorio externo".into());
    }
    for entry in entries {
        let id = entry?.file_name();
        if let Some(id) = id.to_str().filter(|id| valid_id(id)) {
            rows.push(identity(base, id)?)
        }
    }
    Ok(rows)
}
#[derive(Default)]
struct Plan {
    profiles: Vec<String>,
    flags: Vec<String>,
    base: Option<PathBuf>,
    list: bool,
}
fn parse(args: &[String]) -> Result<Plan> {
    let mut p = Plan::default();
    let mut has_url = false;
    for arg in args {
        if arg == "--list-profiles" {
            p.list = true
        } else if let Some(id) = arg.strip_prefix("--profile=") {
            if id != "default" && !valid_id(id) {
                return Err("Perfil inválido".into());
            }
            if !p.profiles.iter().any(|v| v == id) {
                p.profiles.push(id.into())
            }
            if p.profiles.len() > 8 {
                return Err("Se admiten hasta 8 perfiles".into());
            }
        } else if let Some(layout) = arg.strip_prefix("--layout=") {
            if !matches!(
                layout,
                "classic"
                    | "left"
                    | "right"
                    | "bottom"
                    | "focus"
                    | "compact"
                    | "left-small"
                    | "right-small"
                    | "floating"
                    | "dock"
                    | "notch"
            ) {
                return Err("Disposición inválida".into());
            }
            p.flags.push(format!("--siam-layout={layout}"))
        } else if matches!(arg.as_str(), "--setup" | "--gamer" | "--free-software-only") {
            p.flags.push(format!("--siam-{}", &arg[2..]))
        } else if let Some(dir) = arg.strip_prefix("--data-dir=").filter(|d| !d.is_empty()) {
            p.base = Some(std::path::absolute(dir)?)
        } else if let Some(file) = arg.strip_prefix("--policy=").filter(|d| !d.is_empty()) {
            let path = std::path::absolute(file)?;
            if !path.is_file() {
                return Err("No existe la política".into());
            }
            p.flags.push(format!(
                "--siam-policy={}",
                path.to_str().ok_or("Ruta inválida")?
            ))
        } else if !arg.starts_with("--") && !has_url {
            let url = Url::parse(arg)?;
            if !matches!(url.scheme(), "http" | "https")
                || !url.username().is_empty()
                || url.password().is_some()
                || url.host().is_none()
            {
                return Err("Usa una URL HTTP(S) sin credenciales".into());
            }
            p.flags.push(format!("--siam-url={url}"));
            has_url = true
        } else {
            return Err("Opción no admitida. Consulta --help".into());
        }
    }
    if p.profiles.is_empty() {
        p.profiles.push("default".into())
    }
    Ok(p)
}
fn installed_dir() -> Result<PathBuf> {
    let dir = if cfg!(windows) {
        PathBuf::from(env::var_os("APPDATA").ok_or("Falta APPDATA")?)
    } else if cfg!(target_os = "macos") {
        PathBuf::from(env::var_os("HOME").ok_or("Falta HOME")?).join("Library/Application Support")
    } else if let Some(x) = env::var_os("XDG_CONFIG_HOME") {
        PathBuf::from(x)
    } else {
        PathBuf::from(env::var_os("HOME").ok_or("Falta HOME")?).join(".config")
    };
    Ok(dir.join("bruma-browser"))
}
fn run() -> Result<u8> {
    let args: Vec<_> = env::args().skip(1).collect();
    if args.is_empty() || args.iter().any(|s| s == "--help") {
        println!("Siam · npm run siam -- [URL] [--profile=ID] [--list-profiles] [--data-dir=RUTA] [--layout=classic|left|right|bottom|focus|compact|left-small|right-small|floating|dock|notch] [--policy=ARCHIVO] [--setup] [--gamer] [--free-software-only]");
        return Ok(0);
    }
    let plan = parse(&args)?;
    #[cfg(feature = "portable")]
    let root = PathBuf::from(
        env::current_exe()?
            .parent()
            .ok_or("Falta el directorio de Siam")?,
    );
    #[cfg(feature = "portable")]
    let root = root.as_path();
    #[cfg(not(feature = "portable"))]
    let root = Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .unwrap()
        .parent()
        .unwrap();
    #[cfg(feature = "portable")]
    let binary = Some(root.join("Siam.exe"));
    #[cfg(not(feature = "portable"))]
    let binary = env::var_os("SIAM_EXECUTABLE")
        .filter(|v| !v.is_empty())
        .map(PathBuf::from);
    if binary.as_ref().is_some_and(|b| !b.is_absolute()) {
        return Err("SIAM_EXECUTABLE debe ser absoluta".into());
    }
    let base = match plan.base.or_else(|| {
        env::var_os("BRUMA_DATA_DIR")
            .filter(|v| !v.is_empty())
            .map(PathBuf::from)
    }) {
        Some(d) => std::path::absolute(d)?,
        None if binary.is_some() => installed_dir()?,
        None => root.join(".bruma-profile"),
    };
    if plan.list {
        println!("{}", serde_json::to_string_pretty(&list(&base)?)?);
        return Ok(0);
    }
    for id in &plan.profiles {
        identity(&base, id)?;
    }
    let dev = binary.is_none();
    let exe = binary.unwrap_or_else(|| {
        let dist = env::var_os("ELECTRON_OVERRIDE_DIST_PATH")
            .map(PathBuf::from)
            .unwrap_or_else(|| root.join("node_modules/electron/dist"));
        dist.join(if cfg!(windows) {
            "electron.exe"
        } else if cfg!(target_os = "macos") {
            "Electron.app/Contents/MacOS/Electron"
        } else {
            "electron"
        })
    });
    if !exe.is_absolute() || !exe.is_file() {
        return Err("No se encontró el ejecutable de Siam o Electron".into());
    }
    let mut children = Vec::new();
    for id in &plan.profiles {
        let mut command = Command::new(&exe);
        if dev {
            command.arg(root);
        }
        children.push(
            command
                .arg(format!("--bruma-profile={id}"))
                .args(&plan.flags)
                .env("BRUMA_DATA_DIR", &base)
                .spawn()?,
        );
    }
    let mut code = 0;
    for mut child in children {
        let status = child.wait()?;
        if code == 0 && !status.success() {
            code = status
                .code()
                .and_then(|n| u8::try_from(n).ok())
                .unwrap_or(1)
        }
    }
    Ok(code)
}
fn main() -> ExitCode {
    match run() {
        Ok(code) => ExitCode::from(code),
        Err(err) => {
            eprintln!("Siam: {err}");
            ExitCode::FAILURE
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn multiple_profiles() {
        let id = "12345678-1234-1234-1234-123456789abc";
        let opt = format!("--profile={id}");
        let plan = parse(
            &[
                "--profile=default",
                &opt,
                &opt,
                "--layout=bottom",
                "--free-software-only",
                "--setup",
                "https://example.com/?a=1&b=2",
            ]
            .map(String::from),
        )
        .unwrap();
        assert_eq!(plan.profiles, ["default", id]);
        assert_eq!(
            plan.flags,
            [
                "--siam-layout=bottom",
                "--siam-free-software-only",
                "--siam-setup",
                "--siam-url=https://example.com/?a=1&b=2"
            ]
        );
    }
    #[test]
    fn launch_flags() {
        let p = parse(
            &[
                "--profile=default",
                "--profile=default",
                "--layout=left",
                "https://example.org",
            ]
            .map(String::from),
        )
        .unwrap();
        assert_eq!(p.profiles, ["default"]);
        assert_eq!(
            p.flags,
            ["--siam-layout=left", "--siam-url=https://example.org/"]
        );
        for s in [
            "--profile=../escape",
            "--layout=bad",
            "--data-dir=",
            "https://user:secret@example.com",
            "file:///a",
            "--inspect",
            "javascript:alert(1)",
        ] {
            assert!(parse(&[s.into()]).is_err())
        }
        assert!(parse(&["https://one.test".into(), "https://two.test".into()]).is_err());
        assert!(parse(
            &(0..9)
                .map(|i| format!("--profile=12345678-1234-1234-1234-123456789ab{i}"))
                .collect::<Vec<_>>()
        )
        .is_err())
    }
}
