#![forbid(unsafe_code)]
use serde_json::{json, Value};
use std::io::{self, BufRead};

fn tools() -> Value {
    json!([
    {"name":"siam.store.search","description":"Find offline boards","inputSchema":{"type":"object","properties":{"query":{"type":"string"}},"additionalProperties":false}},
    {"name":"siam.widgets.preview","description":"List widget titles in a reviewed board","inputSchema":{"type":"object","properties":{"design":{"type":"object"}},"required":["design"],"additionalProperties":false}},
    {"name":"siam.widgets.configure","description":"Return a validated style change without installing it","inputSchema":{"type":"object","properties":{"design":{"type":"object"},"style":{"type":"object"}},"required":["design","style"],"additionalProperties":false}},
    {"name":"siam.tools.list","description":"Read the offline Siam widget catalog","inputSchema":{"type":"object","additionalProperties":false}},
    {"name":"siam.widgets.create","description":"Propose a board for manual review in Siam Creator. Never installs.","inputSchema":{"type":"object","required":["name","widgets"],"properties":{"name":{"type":"string","maxLength":52},"widgets":{"type":"array","items":{"type":"string"},"minItems":1,"maxItems":77}},"additionalProperties":false}}
    ])
}

fn proposal(args: &Value, catalog: &Value) -> Option<Value> {
    let name = args["name"].as_str()?.trim();
    let widgets = args["widgets"].as_array()?;
    if args.as_object()?.len() != 2
        || name.is_empty()
        || name.encode_utf16().count() > 52
        || name.chars().any(char::is_control)
        || !(1..=77).contains(&widgets.len())
    {
        return None;
    }
    let mut ids = Vec::new();
    for w in widgets {
        let id = w.as_str()?;
        catalog.get(id)?;
        if !ids.contains(&id) {
            ids.push(id)
        }
    }
    Some(
        json!({"schema":1,"name":name,"author":"MCP","version":"1.0.0","widgets":ids,"permissions":[]}),
    )
}

fn style_ok(style: &Value, cat: &Value) -> bool {
    let Some(fields) = style.as_object() else {
        return false;
    };
    fields.iter().all(|(key, v)| match key.as_str() {
        "studioRadius" => v.as_u64().is_some_and(|n| n <= 40),
        "studioBlur" => v.as_u64().is_some_and(|n| n <= 32),
        "studioOpacity" => v.as_u64().is_some_and(|n| (55..=100).contains(&n)),
        "studioLayout" => matches!(v.as_str(), Some("bento" | "grid" | "masonry")),
        "studioFont" => matches!(
            v.as_str(),
            Some("system-ui" | "serif" | "monospace" | "inherit")
        ),
        "studioTint" => v.as_str().is_some_and(|s| {
            s.is_empty()
                || (s.len() == 7
                    && s.starts_with('#')
                    && s[1..].bytes().all(|b| b.is_ascii_hexdigit()))
        }),
        "widgetPack" => matches!(
            v.as_str(),
            Some(
                "Glass"
                    | "Cyberpunk"
                    | "Pixel"
                    | "Zen"
                    | "Developer"
                    | "Cozy"
                    | "Mono"
                    | "Trip"
                    | "Desk"
            )
        ),
        "wideWidgets" => v.as_array().is_some_and(|ids| {
            ids.len() <= 77
                && ids
                    .iter()
                    .all(|id| id.as_str().is_some_and(|s| cat.get(s).is_some()))
        }),
        _ => false,
    })
}
fn design(a: &Value, cat: &Value, configure: bool) -> Option<Value> {
    let mut d = a["design"].clone();
    if a.as_object()?.len() != if configure { 2 } else { 1 }
        || d["schema"] != 1
        || d["permissions"] != json!([])
        || d["author"].as_str()?.encode_utf16().count() > 48
        || d.as_object()?.keys().any(|k| {
            !matches!(
                k.as_str(),
                "schema" | "permissions" | "author" | "widgets" | "name" | "version" | "style"
            )
        })
    {
        return None;
    }
    let version = d["version"].as_str()?;
    if version.split('.').count() != 3
        || version
            .split('.')
            .any(|n| n.is_empty() || n.len() > 4 || !n.bytes().all(|b| b.is_ascii_digit()))
    {
        return None;
    }
    let clean = proposal(&json!({"name":d["name"],"widgets":d["widgets"]}), cat)?;
    d["widgets"] = clean["widgets"].clone();
    if d.get("style").is_none() {
        d["style"] = json!({})
    }
    if !style_ok(&d["style"], cat) {
        return None;
    }
    if configure {
        if !style_ok(&a["style"], cat) {
            return None;
        }
        d["style"]
            .as_object_mut()?
            .extend(a["style"].as_object()?.clone());
        Some(d)
    } else {
        Some(Value::Array(
            d["widgets"]
                .as_array()?
                .iter()
                .map(|w| cat[w.as_str().unwrap()].clone())
                .collect(),
        ))
    }
}
fn search(a: &Value) -> Option<Value> {
    if a.as_object()?.keys().any(|k| k != "query") {
        return None;
    }
    let q = match a.get("query") {
        Some(s) => s.as_str()?.to_lowercase(),
        None => String::new(),
    };
    let mut rows: Vec<Value> = serde_json::from_str(include_str!("../boards.json")).ok()?;
    rows.retain(|d| {
        d["name"].to_string().to_lowercase().contains(&q)
            || d["widgets"].as_array().is_some_and(|ids| {
                ids.iter()
                    .any(|v| v.as_str().is_some_and(|s| s.to_lowercase().contains(&q)))
            })
    });
    Some(Value::Array(rows))
}
fn dispatch(msg: &Value, ready: &mut bool, cat: &Value) -> Option<Value> {
    let method = msg["method"].as_str()?;
    if msg["jsonrpc"] != "2.0" {
        return None;
    }
    if method == "initialize" {
        *ready = true;
        return Some(
            json!({"protocolVersion":"2025-06-18","capabilities":{"tools":{},"prompts":{}},"serverInfo":{"name":"siam-native","version":env!("CARGO_PKG_VERSION")}}),
        );
    }
    if method == "ping" {
        return Some(json!({}));
    }
    if !*ready {
        return None;
    }
    let p = &msg["params"];
    match method {
        "tools/list" => Some(json!({"tools":tools()})),
        "prompts/list" => Some(
            json!({"prompts":[{"name":"plan-workspace","description":"Plan a minimal, permission-free Siam board"}]}),
        ),
        "prompts/get" if p["name"] == "plan-workspace" => Some(
            json!({"messages":[{"role":"user","content":{"type":"text","text":"Ask about my goal. Read siam.tools.list. Propose up to four existing widgets via siam.widgets.create. Explain each choice and show JSON for review, without installing anything."}}]}),
        ),
        "tools/call" => {
            let args = p.get("arguments").cloned().unwrap_or(json!({}));
            let value = match p["name"].as_str()? {
                "siam.tools.list" if args == json!({}) => Some(cat.clone()),
                "siam.store.search" => search(&args),
                "siam.widgets.preview" => design(&args, cat, false),
                "siam.widgets.configure" => design(&args, cat, true),
                "siam.widgets.create" => proposal(&args, cat),
                "siam.tools.list" => None,
                _ => return None,
            };
            Some(
                json!({"isError":value.is_none(),"content":[{"type":"text","text":value.map(|v|v.to_string()).unwrap_or_else(||"Invalid tool or parameters".into())}]}),
            )
        }
        _ => None,
    }
}

fn main() {
    let cat: Value = serde_json::from_str(include_str!("../widgets.json")).unwrap();
    let mut input = io::stdin().lock();
    let mut ready = false;
    loop {
        let mut buf = Vec::new();
        let Ok(n) = std::io::Read::take(&mut input, 65537).read_until(b'\n', &mut buf) else {
            break;
        };
        if n == 0 || n > 65536 {
            break;
        }
        let Ok(msg) = serde_json::from_slice::<Value>(&buf) else {
            println!(
                "{}",
                json!({"jsonrpc":"2.0","id":null,"error":{"code":-32700,"message":"Parse error"}})
            );
            continue;
        };
        let id = &msg["id"];
        if !id.is_string() && !id.is_number() {
            continue;
        }
        let out = match dispatch(&msg, &mut ready, &cat) {
            Some(result) => json!({"jsonrpc":"2.0","id":id,"result":result}),
            None => {
                json!({"jsonrpc":"2.0","id":id,"error":{"code":-32601,"message":"Unknown method or not initialized"}})
            }
        };
        println!("{}", out);
    }
}

#[test]
fn deny_untrusted() {
    let cat = json!({"calc":"Calculator"});
    assert!(proposal(&json!({"name":"a","widgets":["calc"]}), &cat).is_some());
    for data in [
        json!({"name":"a","widgets":["calc"],"permissions":["fs"]}),
        json!({"name":"a","widgets":["exec"]}),
        json!({"name":"","widgets":["calc"]}),
    ] {
        assert!(proposal(&data, &cat).is_none())
    }
    assert!(dispatch(
        &json!({"jsonrpc":"2.0","method":"tools/list"}),
        &mut false,
        &cat
    )
    .is_none());
}
