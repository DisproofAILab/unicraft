"""Serve the static project under its Pages path and stream local camera files."""

import argparse
import json
import re
import shutil
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from urllib.parse import unquote, urlsplit

from checkpoint import DEFAULT_CHECKPOINT, MANIFEST, ROOT, collect, read_json


class PreviewHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, base, media, inventory, **kwargs):
        self.base = base
        self.media = media
        self.inventory = inventory
        super().__init__(*args, directory=str(ROOT / "docs"), **kwargs)

    def list_directory(self, path):
        self.send_error(404)
        return None

    def send_head(self):
        path = unquote(urlsplit(self.path).path)
        if path in {"/", self.base}:
            self.send_response(302)
            self.send_header("Location", self.base + "/")
            self.end_headers()
            return None

        if not path.startswith(self.base + "/"):
            self.send_error(404)
            return None
        relative = path[len(self.base):]
        if relative == "/_local-preview":
            if not self.media:
                self.send_response(204)
                self.end_headers()
                return None
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(self.inventory)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            return BytesIO(self.inventory)
        if relative.startswith("/footage/"):
            match = re.fullmatch(r"/footage/([\w-]+)/([\w-]+)\.mp4", relative)
            video = self.media.get(match[1], {}).get(match[2]) if match else None
            if video is None:
                self.send_error(404)
                return None
            return self.video_headers(video)
        if re.fullmatch(r"/assets/[\w-]+\.mp4", relative):
            return self.video_headers(ROOT / "docs" / relative[1:])

        # Leave URL escapes intact so the static handler decodes paths once.
        self.path = self.path[len(self.base):]
        return super().send_head()

    def video_headers(self, path):
        try:
            stream = path.open("rb")
        except OSError:
            self.send_error(404)
            return None
        size = path.stat().st_size
        start, end = 0, size - 1
        range_header = self.headers.get("Range")
        if range_header:
            match = re.fullmatch(r"bytes=(\d*)-(\d*)", range_header)
            if match:
                first, last = match.groups()
                if first:
                    start = int(first)
                    if last:
                        end = min(end, int(last))
                elif last:
                    start = max(0, size - int(last))
                else:
                    match = None
            if not match or start > end or start >= size:
                stream.close()
                self.send_response(416)
                self.send_header("Content-Range", f"bytes */{size}")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return None
            self.send_response(206)
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        else:
            self.send_response(200)
        stream.seek(start)
        self.video_bytes = end - start + 1
        self.send_header("Content-Type", "video/mp4")
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(self.video_bytes))
        self.end_headers()
        return stream

    def copyfile(self, source, output):
        remaining = getattr(self, "video_bytes", None)
        if remaining is None:
            shutil.copyfileobj(source, output)
            return
        try:
            while remaining:
                chunk = source.read(min(remaining, 64 * 1024))
                if not chunk:
                    break
                output.write(chunk)
                remaining -= len(chunk)
        except (BrokenPipeError, ConnectionResetError):
            # Camera switches and seeking can cancel an in-flight video range.
            pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoint", type=Path, default=DEFAULT_CHECKPOINT)
    parser.add_argument("--port", type=int, default=4173)
    parser.add_argument("--base-path", default="/unicraft-preview-site")
    parser.add_argument("--static-only", action="store_true",
                        help="Preview the hosted site with only the bundled demo")
    args = parser.parse_args()
    base = "/" + args.base_path.strip("/")
    if not re.fullmatch(r"/[\w.-]+", base):
        parser.error("--base-path must be one path segment")

    media = {}
    if not args.static_only and args.checkpoint.is_dir():
        manifest, media = collect(args.checkpoint.resolve())
        # Videos may become available after the manifest was written.
        saved_manifest = read_json(MANIFEST)
        for row, saved in zip(manifest["episodes"], saved_manifest["episodes"]):
            row["views"] = saved["views"]
        if manifest != saved_manifest:
            parser.error("Checkpoint differs from the website manifest. Regenerate it with tools/checkpoint.py.")
    elif not args.static_only:
        print("Checkpoint directory unavailable. Serving the bundled demo only.", flush=True)

    inventory = json.dumps({episode_id: list(views) for episode_id, views in media.items()}).encode()
    handler = partial(PreviewHandler, base=base, media=media, inventory=inventory)
    with ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
        print(f"Local preview: http://127.0.0.1:{server.server_port}{base}/", flush=True)
        print(f"Local camera recordings: {sum(map(len, media.values()))}", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
