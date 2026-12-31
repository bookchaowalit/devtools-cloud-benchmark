"""Deploy (stand-in scripts), measure the real service over HTTP, destroy, publish the records."""

import json
import os
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from runner import build_site, orchestrate
from tests.test_contract import Server

ROOT = Path(__file__).resolve().parents[2]
CREDENTIALS = {
    "FLY_API_TOKEN": "made-up",
    "FLY_ORG": "made-up",
    "RENDER_API_KEY": "made-up",
    "RENDER_OWNER_ID": "made-up",
    "BENCH_RUN_ID": "test",
}


def stand_in(targets: Path, name: str, url: str) -> None:
    (targets / name).mkdir(parents=True)
    (targets / name / "deploy.sh").write_text(f"#!/bin/sh\necho {url}\n")
    (targets / name / "destroy.sh").write_text("#!/bin/sh\ntrue\n")
    for script in (targets / name).iterdir():
        script.chmod(0o755)


class PublishTest(unittest.TestCase):
    def test_only_a_full_run_that_passed_the_contract_reaches_the_page_data(self):
        with (
            tempfile.TemporaryDirectory() as raw,
            Server("app.main:app", ROOT, {"BENCH_TARGET": "fly"}) as srv,
        ):
            tmp = Path(raw)
            # One service answers for both: it says "fly", so the "render" run fails the contract.
            for name in ("fly", "render"):
                stand_in(tmp / "targets", name, srv.url)
            with mock.patch.dict(os.environ, CREDENTIALS):
                code = orchestrate.main(
                    [
                        "--targets",
                        "fly,render",
                        "--quick",
                        "--targets-dir",
                        str(tmp / "targets"),
                        "--out",
                        str(tmp / "results"),
                    ]
                )
            self.assertEqual(code, 1)

            (tmp / "site").mkdir()
            shutil.copytree(tmp / "results", tmp / "smoke")
            with mock.patch.object(build_site, "ROOT", tmp):
                build_site.main()
                self.assertEqual(
                    json.loads((tmp / "site/data.json").read_text())["runs"], [], "smoke runs"
                )

                # As a full run would have written them.
                for path in (tmp / "results").glob("*/record.json"):
                    record = json.loads(path.read_text())
                    record["settings"]["quick"] = False
                    path.write_text(json.dumps(record))
                build_site.main()
            data = json.loads((tmp / "site/data.json").read_text())

        self.assertEqual([run["target"] for run in data["runs"]], ["fly"])
        run = data["runs"][0]
        self.assertEqual(run["id"], "fly")
        # What site/app.js reads from a published run.
        self.assertEqual(run["target_spec"]["provider"], "Fly.io")
        self.assertTrue(run["started_at"])
        for name in ("deploy_s", "ready_s"):
            self.assertIsInstance(run["metrics"][name], float)
        for group, names in (
            ("latency_sequential", ("p50_ms", "p95_ms")),
            ("load_items", ("rps_median", "p95_ms", "error_rate")),
            ("load_cpu", ("rps_median",)),
        ):
            for name in names:
                self.assertIsInstance(run["metrics"][group][name], (int, float), f"{group}.{name}")


if __name__ == "__main__":
    unittest.main()
