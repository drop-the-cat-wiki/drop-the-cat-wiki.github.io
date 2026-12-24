#!/usr/bin/env python3
"""Live preview on http://localhost:8765. Rebuilds when a file changes, and open pages reload themselves.
If a build fails, the pages stay as they were and show the errors at the bottom."""
import http.server, pathlib, subprocess, sys, threading, time
HERE = pathlib.Path(__file__).resolve().parent
SITE, PORT = HERE / "docs", 8765
WATCH = ["content", "theme", "data", "images", "builder", "build.py", "types.yaml"]
state = {"n": 0, "error": ""}
# Added to every page: asks for the number of the last build and reloads when it changes.
RELOAD = b"""<script>{let v;setInterval(async()=>{try{const n=await(await fetch('/__version')).text();if(v&&n!==v)location.reload();v=n}catch{}},700)}</script>"""

def stamp():
    files = [f for w in WATCH for f in ([HERE / w] if (HERE / w).is_file() else (HERE / w).rglob("*"))]
    return max((f.stat().st_mtime_ns for f in files if f.exists()), default=0), len(files)

def watch():
    last = None
    while True:
        now = stamp()
        if now != last and (HERE / "build.py").exists():
            time.sleep(0.3)
            last = stamp()
            run = subprocess.run([sys.executable, HERE / "build.py"], capture_output=True, text=True)
            state["error"] = "" if run.returncode == 0 else run.stdout + run.stderr
            state["n"] += 1
            print(time.strftime("%H:%M:%S"), (run.stdout + run.stderr).strip()[-600:], flush=True)
        time.sleep(0.5)

class Page(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a): super().__init__(*a, directory=str(SITE))
    def log_message(self, *a): pass
    def send(self, body, kind):
        self.send_response(200); self.send_header("Content-Type", kind); self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        path = self.path.split("?")[0].split("#")[0]
        if path == "/__version": return self.send(str(state["n"]).encode(), "text/plain")
        f = SITE / (path.lstrip("/") or "index.html")
        if f.suffix == ".html" and f.is_file() and f.resolve().is_relative_to(SITE):
            note = f"<pre style='background:#300;color:#fdd;padding:1em;margin:0;white-space:pre-wrap'>{state['error'].replace('<', '&lt;')}</pre>".encode() if state["error"] else b""
            return self.send(f.read_bytes() + note + RELOAD, "text/html; charset=utf-8")
        super().do_GET()

threading.Thread(target=watch, daemon=True).start()
print(f"http://localhost:{PORT}", flush=True)
http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Page).serve_forever()
