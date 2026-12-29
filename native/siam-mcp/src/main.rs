#![forbid(unsafe_code)]
use serde_json::{json, Value};
use std::io::{self, BufRead};

fn tools() -> Value {
    json!([
    {"name":"siam.tools.list","description":"Read the offline Siam widget catalog","inputSchema":{"type":"object","additionalProperties":false}},
    {"name":"siam.widgets.create","description":"Propose a board for manual review in Siam Creator. Never installs.","inputSchema":{"type":"object","required":["name","widgets"],"properties":{"name":{"type":"string","maxLength":52},"widgets":{"type":"array","items":{"type":"string"},"minItems":1,"maxItems":65}},"additionalProperties":false}}
    ])
}

fn proposal(args: &Value, catalog: &Value) -> Option<Value> {
    let name = args["name"].as_str()?.trim();
    let widgets = args["widgets"].as_array()?;
    if args.as_object()?.len() != 2
        || name.is_empty()
        || name.encode_utf16().count() > 52
        || name.chars().any(char::is_control)
        || !(1..=65).contains(&widgets.len())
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
                "siam.widgets.create" => proposal(&args, cat),
                _ => None,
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
