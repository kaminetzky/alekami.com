# Serves lab/public for iphone.sh, never from a cache, and with FINGER=1 puts finger.js into every page.   usage: finger.py <port>
import http.server, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "public")

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a): super().__init__(*a, directory=ROOT)
    def log_message(self, *a): pass
    def send(self, body, kind):
        self.send_response(200); self.send_header("Content-Type", kind); self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)
    def end_headers(self):
        self.send_header("Cache-Control", "no-store"); super().end_headers()      # or Safari tests the script from an hour ago
    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/__finger.js": return self.send(open(os.path.join(HERE, "finger.js"), "rb").read(), "text/javascript")
        page = os.path.join(ROOT, path.lstrip("/"), "index.html")
        if os.environ.get("FINGER") and path.endswith("/") and os.path.isfile(page): return self.send(open(page, "rb").read().replace(b"<head>", b'<head><script src="/__finger.js"></script>', 1), "text/html; charset=utf-8")
        super().do_GET()
    def do_POST(self):
        print(self.rfile.read(int(self.headers.get("Content-Length", 0))).decode("utf-8", "replace"), flush=True)
        self.send(b"", "text/plain")

class Server(http.server.ThreadingHTTPServer):
    def handle_error(self, *a): pass      # Safari drops connections all the time, that is not worth a page of text

Server(("127.0.0.1", int(sys.argv[1])), Handler).serve_forever()
