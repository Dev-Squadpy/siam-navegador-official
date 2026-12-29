#![forbid(unsafe_code)]
use sha2::{Digest, Sha256};
use std::{
    collections::BTreeSet,
    env,
    fs::{self, File},
    io::{self, BufWriter, Read, Write},
    path::Path,
};

fn error(message: &str) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, message.to_owned())
}
fn checksum(mut reader: impl Read) -> io::Result<String> {
    let mut digest = Sha256::new();
    let mut buf = [0_u8; 65536];
    loop {
        let n = reader.read(&mut buf)?;
        if n == 0 {
            break;
        }
        digest.update(&buf[..n]);
    }
    Ok(format!("{:x}", digest.finalize()))
}
fn release_sums(dir: &Path) -> io::Result<String> {
    let mut names = BTreeSet::new();
    for entry in fs::read_dir(dir)? {
        let e = entry?;
        if !e.file_type()?.is_file() {
            continue;
        }
        let name = e
            .file_name()
            .into_string()
            .map_err(|_| error("Invalid filename"))?;
        if ![
            ".AppImage",
            ".deb",
            ".tar.gz",
            ".dmg",
            ".zip",
            ".exe",
            ".apk",
        ]
        .iter()
        .any(|s| name.ends_with(s))
        {
            continue;
        }
        if name.contains(['\r', '\n', '\\']) {
            return Err(error("Ambiguous filename"));
        }
        names.insert(name);
    }
    if names.is_empty() {
        return Err(error("No release artifacts found"));
    }
    let mut lines = String::new();
    for name in names {
        let hash = checksum(File::open(dir.join(&name))?)?;
        lines.push_str(&format!("{hash}  {name}\n"));
    }
    Ok(lines)
}
fn domain_rule(line: &str) -> Option<(bool, &str)> {
    let rule = line.trim();
    let allow = rule.starts_with("@@");
    let host = rule
        .strip_prefix("@@")
        .unwrap_or(rule)
        .strip_prefix("||")?
        .strip_suffix('^')?;
    if host.len() > 253
        || !host.contains('.')
        || !host.split('.').all(|label| {
            (1..=63).contains(&label.len())
                && !label.starts_with('-')
                && !label.ends_with('-')
                && label
                    .bytes()
                    .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        })
    {
        return None;
    }
    Some((allow, host))
}
fn domains(args: &[String], packed: bool) -> io::Result<()> {
    if args.len() != 5 {
        return Err(error(
            "Expected output followed by two list and digest pairs",
        ));
    }
    let (mut deny, mut allow) = (BTreeSet::<String>::new(), BTreeSet::<String>::new());
    for pair in args[1..].chunks_exact(2) {
        let mut text = String::new();
        File::open(&pair[0])?
            .take(6_000_001)
            .read_to_string(&mut text)?;
        if text.len() > 6_000_000 || checksum(text.as_bytes())? != pair[1] {
            return Err(error("Filter integrity mismatch"));
        }
        for (except, host) in text.lines().filter_map(domain_rule) {
            let rules = if except { &mut allow } else { &mut deny };
            rules.insert(host.to_owned());
            if rules.len() > 100_000 {
                return Err(error("Too many rules"));
            }
        }
    }
    let mut out = BufWriter::new(File::create(&args[0])?);
    if packed {
        // Big endian, consumed directly by DataInputStream without creating Java strings.
        out.write_all(b"SDF1")?;
        for rules in [&deny, &allow] {
            out.write_all(&(rules.len() as u32).to_be_bytes())?;
            let mut offset = 0u32;
            out.write_all(&offset.to_be_bytes())?;
            for host in rules {
                offset += host.len() as u32;
                out.write_all(&offset.to_be_bytes())?;
            }
            for host in rules {
                out.write_all(host.as_bytes())?;
            }
        }
        return out.flush();
    }
    for (i, (prefix, domain)) in deny
        .iter()
        .map(|d| ("", d))
        .chain(allow.iter().map(|d| ("!", d)))
        .enumerate()
    {
        if i > 0 {
            out.write_all(b"\n")?
        }
        write!(out, "{prefix}{domain}")?;
    }
    out.flush()?;
    eprintln!(
        "Android domain filter: {} block rules, {} allow rules.",
        deny.len(),
        allow.len()
    );
    Ok(())
}
fn main() -> io::Result<()> {
    let args: Vec<_> = env::args().skip(1).collect();
    match args.first().map(String::as_str) {
        Some("checksums") if args.len() == 2 => {
            let dir = Path::new(&args[1]);
            let sums = release_sums(dir)?;
            fs::write(dir.join("SHA256SUMS"), sums)
        }
        Some("domains") => domains(&args[1..], false),
        Some("index") => domains(&args[1..], true),
        _ => Err(error(
            "Use checksums DIR or domains OUTPUT FILE SHA256 FILE SHA256",
        )),
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn hash() {
        assert_eq!(
            checksum("abc".as_bytes()).unwrap(),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        )
    }
    #[test]
    fn rules() {
        assert_eq!(domain_rule("@@||cdn.test^"), Some((true, "cdn.test")));
        assert_eq!(domain_rule(" ||a-b.co.uk^ "), Some((false, "a-b.co.uk")));
        for s in [
            "||ads.test^$third-party",
            "||ads.test^$image",
            "a.test##.ad",
            "/regexp/",
            "||a.test/path^",
            "||a-.test^",
            "||a..test^",
            "||localhost^",
            "||-a.test^",
        ] {
            assert_eq!(domain_rule(s), None)
        }
    }
}
