import gzip
import json
import os
import tempfile
import threading
import unittest
import urllib.request

import serve


class ServeTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.orig_data = serve.DATA_DIR
        self.orig_store = serve.STORE
        self.orig_page = serve.PAGE
        serve.DATA_DIR = self.tmp.name
        serve.STORE = os.path.join(self.tmp.name, "profiles.json")
        serve.PAGE = "index.html"

    def tearDown(self):
        serve.DATA_DIR = self.orig_data
        serve.STORE = self.orig_store
        serve.PAGE = self.orig_page
        self.tmp.cleanup()

    def test_merge_lww_and_tombstone(self):
        now = serve._now_ms()
        base = {
            "rev": 1,
            "profiles": [{"id": "p1", "name": "Demo", "date": "1995-05-01", "time": "08:00", "gender": "M", "updatedAt": now - 5000}],
            "tombstones": {},
            "favs": ["2026-10-01"],
            "favStamps": {"2026-10-01": now - 5000},
        }
        incoming = {
            "profiles": [
                {"id": "p1", "name": "Demo-Old", "date": "1995-05-01", "time": "08:00", "gender": "M", "updatedAt": now - 8000},
                {"id": "p2", "name": "Demo2", "date": "1998-08-08", "time": "10:00", "gender": "F", "updatedAt": now - 1000},
            ],
            "tombstones": {"p1": now - 2000},
            "favs": ["2026-10-01", "2026-10-08"],
            "favStamps": {"2026-10-01": now - 6000, "2026-10-08": now - 1000},
        }
        merged = serve.merge_store(base, incoming)
        ids = [p["id"] for p in merged["profiles"]]
        self.assertEqual(ids, ["p2"])
        self.assertIn("p1", merged["tombstones"])
        self.assertEqual(sorted(merged["favs"]), ["2026-10-01", "2026-10-08"])

    def test_http_gzip_etag_and_profiles_api(self):
        server = serve.Server(("127.0.0.1", 0), serve.Handler)
        port = server.server_address[1]
        t = threading.Thread(target=server.serve_forever, daemon=True)
        t.start()
        try:
            req = urllib.request.Request(f"http://127.0.0.1:{port}/", headers={"Accept-Encoding": "gzip"})
            with urllib.request.urlopen(req, timeout=5) as r:
                self.assertEqual(r.status, 200)
                self.assertEqual(r.headers.get("Content-Encoding"), "gzip")
                etag = r.headers.get("ETag")
                self.assertTrue(etag)
                body = gzip.decompress(r.read()).decode("utf-8")
                self.assertIn("<!doctype html>", body.lower())

            payload = json.dumps({
                "profiles": [{"id": "demo-1", "name": "Test", "date": "2000-01-01", "time": "12:00", "gender": "M", "updatedAt": 5000}],
                "tombstones": {},
                "favs": ["2026-12-26"],
                "favStamps": {"2026-12-26": 5000},
            }).encode("utf-8")
            post = urllib.request.Request(
                f"http://127.0.0.1:{port}/api/profiles",
                data=payload,
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(post, timeout=5) as r:
                res = json.loads(r.read().decode("utf-8"))
                self.assertEqual(res["rev"], 1)
                self.assertEqual(len(res["profiles"]), 1)
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    unittest.main(verbosity=2)
