"""Parse an explicitly supplied snapshot. No fetchers, browser sessions or network calls."""
import json, sys
from urllib.parse import urljoin, urlparse
from scrapling.engines.toolbelt.custom import Response

def main():
    raw=sys.stdin.buffer.read(2000001)
    if len(raw)>2000000: raise ValueError("HTML demasiado grande")
    data=json.loads(raw)
    html=data.get("html", "")
    selector=data.get("selector", "")
    if not isinstance(html,str) or not isinstance(selector,str) or len(selector)>300: raise ValueError("Entrada no válida")
    page=Response(url=data.get("url") or "https://snapshot.invalid/",content=html,status=200,reason="Local snapshot",cookies={},headers={},request_headers={},_log=False)
    results=page.xpath(selector) if data.get("mode")=="xpath" and selector else page.css(selector) if selector else [page]
    rows=[]
    for node in results[:200]:
        if hasattr(node,"get_all_text"):
            attrs=node.attrib
            row={"text":str(node.get_all_text(separator=" ",strip=True))[:10000]}
            for key in ("href","src"):
                value=urljoin(data.get("url") or "",attrs.get(key,""))
                if attrs.get(key) and urlparse(value).scheme in ("http","https"): row[key]=value
        else: row={"text":str(node)[:10000]}
        rows.append(row)
    markdown=page.markdown()[:200000]
    print(json.dumps({"engine":"Scrapling","rows":rows,"markdown":markdown},ensure_ascii=False))

try: main()
except Exception:
    print(json.dumps({"error":"No se pudo extraer; revisa el selector y la instalación scrapling[rag]"}))
    sys.exit(1)
