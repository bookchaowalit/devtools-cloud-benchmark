"""Each route over real HTTP: right request, wrong method, wrong input, limits and headers."""

import json
import unittest
import urllib.error
import urllib.request
from pathlib import Path

from tests.test_contract import Server

ROOT = Path(__file__).resolve().parents[2]


class EndpointTest(unittest.TestCase):
    server: Server

    @classmethod
    def setUpClass(cls):
        cls.server = Server(
            "app.main:app",
            ROOT,
            {"BENCH_TARGET": "local", "BENCH_REGION": "here", "BENCH_COMMIT": "abc1234"},
        )
        cls.server.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.server.__exit__(None, None, None)

    def call(self, path: str, method: str = "GET"):
        request = urllib.request.Request(self.server.url + path, method=method)
        try:
            with urllib.request.urlopen(request, timeout=15) as answer:
                return answer.status, answer.headers, answer.read()
        except urllib.error.HTTPError as error:
            return error.code, error.headers, error.read()

    def json(self, path: str):
        status, headers, body = self.call(path)
        self.assertEqual(headers["content-type"], "application/json", path)
        return status, json.loads(body)

    def test_health_and_info(self):
        self.assertEqual(self.json("/health"), (200, {"status": "ok"}))
        status, info = self.json("/info")
        self.assertEqual(status, 200)
        self.assertGreaterEqual(info.pop("uptime_s"), 0)
        self.assertEqual(info, {"target": "local", "region": "here", "commit": "abc1234"})

    def test_items_first_last_and_outside(self):
        for item in (1, 9999):
            self.assertEqual(self.json(f"/items/{item}")[1]["id"], item)
        for item in (0, -1, 10000, 10**20):
            self.assertEqual(self.json(f"/items/{item}"), (404, {"detail": "item not found"}), item)
        for wrong in ("abc", "1.5", "0x10"):
            self.assertEqual(self.call(f"/items/{wrong}")[0], 422, wrong)

    def test_work_default_bounds_and_wrong_values(self):
        self.assertEqual(self.json("/work")[1]["rounds"], 1000)
        for rounds in (1, 100_000):
            self.assertEqual(self.json(f"/work?n={rounds}")[1]["rounds"], rounds)
        for wrong in ("0", "-5", "100001", "abc", "", "1.5", "1e9"):
            self.assertEqual(self.call(f"/work?n={wrong}")[0], 422, wrong)

    def test_only_get_is_allowed(self):
        for path in ("/health", "/info", "/items/1", "/work"):
            for method in ("POST", "PUT", "DELETE"):
                status, headers, _ = self.call(path, method)
                self.assertEqual((status, headers["allow"]), (405, "GET"), f"{method} {path}")

    def test_unknown_routes(self):
        for path in ("/", "/items", "/items/1/more", "/nothing"):
            self.assertEqual(self.json(path), (404, {"detail": "Not Found"}), path)


if __name__ == "__main__":
    unittest.main()
