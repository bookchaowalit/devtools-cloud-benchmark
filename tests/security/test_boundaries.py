"""What a public benchmark target and a published record must not give away or allow."""

import json
import os
import tempfile
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from unittest import mock

from runner import run
from tests.test_contract import Server

ROOT = Path(__file__).resolve().parents[2]
MARKER = "made-up-secret-value"
PROVIDER_ENV = dict.fromkeys(
    ("RAILWAY_TOKEN", "RENDER_API_KEY", "FLY_API_TOKEN", "GH_TOKEN"), MARKER
)


def fetch(url: str) -> tuple[int, str]:
    try:
        with urllib.request.urlopen(url, timeout=15) as answer:
            return answer.status, str(answer.headers) + answer.read().decode()
    except urllib.error.HTTPError as error:
        return error.code, str(error.headers) + error.read().decode()


class ServiceTest(unittest.TestCase):
    server: Server

    @classmethod
    def setUpClass(cls):
        cls.server = Server("app.main:app", ROOT, PROVIDER_ENV)
        cls.server.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.server.__exit__(None, None, None)

    def test_no_answer_carries_the_servers_environment_or_a_traceback(self):
        for path in ("/health", "/info", "/items/1", "/items/abc", "/work?n=abc", "/nothing"):
            text = fetch(self.server.url + path)[1]
            self.assertNotIn(MARKER, text, path)
            self.assertNotIn("Traceback", text, path)
            self.assertNotIn(str(ROOT), text, path)

    def test_no_self_description_and_no_files(self):
        for path in (
            "/docs",
            "/redoc",
            "/openapi.json",
            "/.env",
            "/app/main.py",
            "/items/..%2F..%2Fpyproject.toml",
            "/%2e%2e/pyproject.toml",
        ):
            self.assertEqual(fetch(self.server.url + path)[0], 404, path)

    def test_a_caller_cannot_ask_for_unbounded_work(self):
        for rounds in ("100001", "999999999999", "9" * 5000):
            self.assertEqual(fetch(f"{self.server.url}/work?n={rounds}")[0], 422, rounds[:20])


class RecordTest(unittest.TestCase):
    def test_a_record_that_gets_published_holds_no_credential_from_the_environment(self):
        with tempfile.TemporaryDirectory() as tmp, Server("app.main:app", ROOT) as srv:
            with mock.patch.dict(os.environ, PROVIDER_ENV):
                code = run.main(["--target", "local", "--url", srv.url, "--quick", "--out", tmp])
            text = (Path(tmp) / "record.json").read_text()
        self.assertEqual(code, 0)
        self.assertNotIn(MARKER, text)
        self.assertEqual(json.loads(text)["contract_failures"], [])


if __name__ == "__main__":
    unittest.main()
