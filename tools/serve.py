"""Optional local server for the study site. The site also works by opening index.html.

Run:  python tools/serve.py        then open http://127.0.0.1:8737

It is needed only to make the GIF files again: open /tools/export_gifs.html, which sends
each animation here frame by frame. Needs Pillow (pip install pillow) for that step.
"""
import base64, http.server, io, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def make_gif(name, frames, ms):
    from PIL import Image
    pics = [Image.open(io.BytesIO(base64.b64decode(f.split(",")[1]))).convert("RGB") for f in frames]
    # one palette for the whole animation, taken from a contact sheet, so colours do not flicker
    w, h = pics[0].size
    pick = pics[:: max(1, len(pics) // 24)]
    sheet = Image.new("RGB", (w, h * len(pick)))
    for i, p in enumerate(pick):
        sheet.paste(p, (0, i * h))
    pal = sheet.quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    out = [p.quantize(palette=pal, dither=Image.Dither.NONE) for p in pics]
    path = os.path.join(ROOT, "assets", "gifs", name + ".gif")
    out[0].save(path, save_all=True, append_images=out[1:], duration=ms, loop=0, optimize=True)
    return os.path.getsize(path)


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_POST(self):
        data = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if self.path != "/gif" or not re.fullmatch(r"[a-z]+", data["name"]):
            self.send_error(400)
            return
        size = make_gif(data["name"], data["frames"], data["ms"])
        self.send_response(200)
        self.end_headers()
        self.wfile.write(str(size).encode())

    def log_message(self, *a):
        pass


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 64      # a page asks for many files at once


if __name__ == "__main__":
    print("http://127.0.0.1:8737")
    Server(("127.0.0.1", 8737), Handler).serve_forever()
