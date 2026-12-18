"""The static results page stays on the Reader shell and the site floor (stdlib only)."""

import json
import re
import unittest
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "site"


class SiteTest(unittest.TestCase):
    def setUp(self):
        self.html = (SITE / "index.html").read_text()
        self.script = (SITE / "app.js").read_text()

    def test_uses_the_shell_and_a_self_hosted_font(self):
        self.assertIn('href="reader-shell.css"', self.html)
        self.assertIn('class="rs"', self.html)
        self.assertIn('href="#main"', self.html)
        self.assertIn('id="main"', self.html)
        for name in (
            "b612-latin-400-normal",
            "b612-latin-700-normal",
            "b612-mono-latin-400-normal",
            "b612-mono-latin-700-normal",
        ):
            self.assertTrue((SITE / "fonts" / f"{name}.woff2").is_file())
        self.assertNotRegex(self.html, r"fonts\.googleapis|vercel-insights|speed-insights")

    def test_font_ships_with_the_full_ofl_text(self):
        ofl = (SITE / "fonts" / "OFL.txt").read_text()
        self.assertIn("Copyright", ofl)
        self.assertIn("The B612 Project Authors", ofl)
        self.assertIn("SIL OPEN FONT LICENSE Version 1.1", ofl)
        self.assertIn("PERMISSION & CONDITIONS", ofl)
        self.assertIn("DISCLAIMER", ofl)
        self.assertIn("OFL.txt", (SITE / "fonts" / "LICENSE.txt").read_text())

    def test_metric_legend_matches_what_the_runner_measures(self):
        legend = re.sub(r"\s+", " ", self.html)
        self.assertIn("deploy script takes to return", legend)
        self.assertIn("deploy script returning to the first <code>/health</code>", legend)
        self.assertNotIn("under the same load", legend)
        self.assertIn("separate test: 4 concurrent connections for 20 seconds", legend)
        self.assertIn("20 concurrent connections, median of 3 runs of 30 seconds", legend)

    def test_links_back_to_the_hub_and_redirects_more_projects(self):
        self.assertIn('href="https://bookchaowalit.com/"', self.html)
        redirects = json.loads((SITE / "vercel.json").read_text())["redirects"]
        self.assertIn(
            {
                "source": "/more-projects",
                "destination": "https://bookchaowalit.com/",
                "permanent": True,
            },
            redirects,
        )
        self.assertIn(
            "cloud-benchmark-lab.vercel.app/sitemap.xml", (SITE / "robots.txt").read_text()
        )

    def test_empty_and_error_states_say_what_happens_next(self):
        self.assertIn('role="status"', self.html)
        for text in (
            "The first run will appear here",
            "Not measured yet",
            "paid cloud resources",
            "ADR-0003-railway.md",
            "ADR-0004-render.md",
            "ADR-0005-fly.md",
            "ADR-0006-cloud-run.md",
            "Could not load the results",
            "Not measured yet. The first run will appear here.",
            "What is measured:",
            "AbortController",
        ):
            self.assertIn(text, self.script)
        # Plain words for readers: no workflow or decision jargon on the page.
        for jargon in ("workflow_dispatch", "cost decision", "ADR proposed"):
            self.assertNotIn(jargon, self.script)

    def test_empty_comparison_table_uses_the_card_metrics_and_no_numbers(self):
        for text in (
            "function emptyTable()",
            "How the results will compare",
            "after the first run",
            'scope: "col"',
            'scope: "row"',
        ):
            self.assertIn(text, self.script)
        # Every metric row matches a label the result cards already use.
        for label in (
            "Deploy",
            "Ready",
            "Sequential p50",
            "Sequential p95",
            "Load requests/s",
            "Load p95",
            "CPU requests/s",
            "Errors",
        ):
            self.assertIn(f'stat("{label}"', self.script)
            self.assertIn(f'["{label}"', self.script)

    def test_visitor_text_has_no_internal_terms(self):
        visible = re.sub(r"\s+", " ", self.html + self.script)
        for term in (
            "digest",
            "Scales to zero",
            "(ADR)",
            "Loading the published runs",
            "error.message",
        ):
            self.assertNotIn(term, visible)

    def test_loading_state_is_bounded_and_has_a_no_script_fallback(self):
        self.assertIn("LOAD_TIMEOUT_MS", self.script)
        self.assertIn("AbortError", self.script)
        self.assertIn("<noscript>", self.html)

    def test_errors_above_zero_are_marked(self):
        self.assertIn("dd.dataset.bad", self.script)
        self.assertIn('[data-bad="true"]', (SITE / "site.css").read_text())

    def test_each_provider_keeps_one_lane_colour(self):
        css = (SITE / "site.css").read_text()
        for lane in ("railway", "render", "fly", "cloudrun"):
            self.assertIn(f'lane: "{lane}"', self.script)
            self.assertIn(f'[data-lane="{lane}"]', css)
        self.assertIn("li.dataset.lane = run.target", self.script)

    def test_no_text_below_12px_in_site_css(self):
        sizes = [
            int(s)
            for s in re.findall(r"font(?:-size)?:[^;]*?(\d+)px", (SITE / "site.css").read_text())
        ]
        self.assertTrue(sizes)
        self.assertGreaterEqual(min(sizes), 12)


if __name__ == "__main__":
    unittest.main()
