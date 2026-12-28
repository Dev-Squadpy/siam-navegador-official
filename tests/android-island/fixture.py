"""Loopback only. Verify the bridge contract without downloading a language model."""
from http.server import BaseHTTPRequestHandler, HTTPServer
import json

class Fixture(BaseHTTPRequestHandler):
    def send_json(self, data):
        raw=json.dumps(data).encode()
        self.send_response(200)
        self.send_header("Content-Type","application/json")
        self.send_header("Content-Length",str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        if self.path != "/api/tags":
            return self.send_error(404)
        self.send_json({"models":[{"name":"qa-model","size":1048576}]})

    def do_POST(self):
        if self.path != "/api/generate":
            return self.send_error(404)
        payload=json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if "islaQA" not in payload["prompt"] or not payload["model"]:
            return self.send_error(400)
        self.send_json({"response":'["pet"]',"eval_count":3,"prompt_eval_count":1})

HTTPServer(("127.0.0.1",11434),Fixture).serve_forever()
