// Cloud Benchmark Lab page: reads data.json and shows the latest passing run per target as a card,
// or, before the first run, the planned targets with their setup and how runs start.
(function () {
  const REPO = "https://github.com/bookchaowalit/devtools-cloud-benchmark";
  const LOAD_TIMEOUT_MS = 15000;
  // Planned targets, as set in runner/targets.py and the README. Shown as cards while nothing is published.
  const PLANNED = [
    { name: "Railway", lane: "railway", adr: "ADR-0003-railway.md", size: "Usage-based, 1 replica", image: "Built by Railway from the same code", idle: "Stays running" },
    { name: "Render", lane: "render", adr: "ADR-0004-render.md", size: "Starter: 0.5 CPU, 512 MB", image: "Same prebuilt image as the others", idle: "Stays running" },
    { name: "Fly.io", lane: "fly", adr: "ADR-0005-fly.md", size: "shared-cpu-1x, 512 MB", image: "Same prebuilt image as the others", idle: "Stops when idle" },
    { name: "Google Cloud Run", lane: "cloudrun", adr: "ADR-0006-cloud-run.md", size: "1 vCPU, 512 MiB, max 1", image: "Same prebuilt image as the others", idle: "Stops when idle" },
  ];
  const el = (tag, attrs = {}, text) => { const n = document.createElement(tag); Object.assign(n, attrs); if (text !== undefined) n.textContent = text; return n; };
  const fmt = (v, d = 0) => (v === null || v === undefined ? "—" : Number(v).toFixed(d));
  const day = (iso) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(iso));

  function stat(label, value, unit, bad) {
    const box = el("div");
    const dd = el("dd", {}, value);
    if (unit && value !== "—") dd.append(el("small", {}, unit));
    if (bad) dd.dataset.bad = "true";
    box.append(el("dt", {}, label), dd);
    return box;
  }

  function card(run) {
    const m = run.metrics || {}, spec = run.target_spec || {};
    const li = el("li", { className: "cb-target" });
    li.dataset.lane = run.target;
    li.append(el("h3", {}, spec.provider || run.target), el("p", { className: "cb-size" }, spec.size || "Size not recorded"));
    const errors = m.load_items?.error_rate;
    const dl = el("dl", { className: "cb-stats" });
    dl.append(
      stat("Deploy", fmt(m.deploy_s, 1), "s"),
      stat("Ready", fmt(m.ready_s, 1), "s"),
      stat("Sequential p50", fmt(m.latency_sequential?.p50_ms, 1), "ms"),
      stat("Sequential p95", fmt(m.latency_sequential?.p95_ms, 1), "ms"),
      stat("Load requests/s", fmt(m.load_items?.rps_median), ""),
      stat("Load p95", fmt(m.load_items?.p95_ms, 1), "ms"),
      stat("CPU requests/s", fmt(m.load_cpu?.rps_median, 1), ""),
      stat("Errors", errors === null || errors === undefined ? "—" : `${fmt(errors * 100, 2)}%`, "", Boolean(errors && errors > 0)),
    );
    const link = el("a", { className: "cb-run", href: `${REPO}/tree/main/results/${encodeURIComponent(run.id)}` }, `Run record, ${day(run.started_at)}`);
    li.append(dl, link);
    return li;
  }

  function empty(title, text) {
    const box = el("div", { className: "rs-empty" });
    box.append(el("h3", {}, title), el("p", {}, text));
    return box;
  }

  /** A planned target: its setup now, its numbers after the first run that passes the contract. */
  function plannedCard(target) {
    const li = el("li", { className: "cb-target" });
    li.dataset.lane = target.lane;
    const head = el("div", { className: "cb-target-head" });
    head.append(el("h3", {}, target.name), el("span", { className: "cb-pending" }, "Not measured yet"));
    const dl = el("dl", { className: "cb-setup" });
    for (const [label, value] of [["Region", "Singapore"], ["Size", target.size], ["Image", target.image], ["When idle", target.idle]]) {
      const row = el("div");
      row.append(el("dt", {}, label), el("dd", {}, value));
      dl.append(row);
    }
    const link = el("a", { className: "cb-run", href: `${REPO}/blob/main/docs/adr/${target.adr}` }, `Why ${target.name}`);
    li.append(head, dl, link);
    return li;
  }

  // Metric rows for the comparison table: the same names and units as the result cards and the legend below.
  const METRICS = [
    ["Deploy", "s"], ["Ready", "s"], ["Sequential p50", "ms"], ["Sequential p95", "ms"],
    ["Load requests/s", ""], ["Load p95", "ms"], ["CPU requests/s", ""], ["Errors", "%"],
  ];

  /** Empty comparison table: one column per planned target, one row per metric, every cell not measured yet. */
  function emptyTable() {
    const wrap = el("div", { className: "cb-compare rs-prose" });
    const scroll = el("div", { className: "rs-table" });
    // Focusable and named so keyboard users can scroll it if it is ever wider than the screen.
    scroll.tabIndex = 0;
    scroll.setAttribute("role", "region");
    scroll.setAttribute("aria-label", "Results per target");
    const table = el("table");
    table.append(el("caption", { className: "rs-sr" }, "Results per target, not measured yet"));
    const headRow = el("tr");
    headRow.append(el("th", { scope: "col" }, "Metric"));
    PLANNED.forEach((target) => {
      const th = el("th", { scope: "col" }, target.name);
      th.dataset.lane = target.lane;
      headRow.append(th);
    });
    const thead = el("thead");
    thead.append(headRow);
    const tbody = el("tbody");
    for (const [label, unit] of METRICS) {
      const row = el("tr");
      const th = el("th", { scope: "row" }, label);
      if (unit) th.append(el("small", {}, ` (${unit})`));
      row.append(th);
      PLANNED.forEach(() => {
        const td = el("td");
        td.append(el("span", { className: "cb-dash" }, "—"), el("span", { className: "rs-sr" }, "Not measured yet"));
        td.firstChild.setAttribute("aria-hidden", "true");
        row.append(td);
      });
      tbody.append(row);
    }
    table.append(thead, tbody);
    scroll.append(table);
    wrap.append(
      el("h3", {}, "How the results will compare"),
      scroll,
      el("p", { className: "cb-note" }, "— means not measured yet. The numbers appear here after the first run."),
    );
    return wrap;
  }

  function plannedTargets() {
    const wrap = el("div", { className: "cb-planned" });
    const notes = [
      "What is measured: how long each target takes to deploy and become ready, response time, load throughput, CPU load and errors. Each is explained below.",
      "The first results appear here, one card per target, with a link to its full run record.",
      "Each target is started, measured and deleted by hand, one at a time, because every run uses paid cloud resources for a few minutes. A target gets numbers only after a full run passes the contract.",
    ];
    const list = el("ul", { className: "cb-targets" });
    PLANNED.forEach((target) => list.append(plannedCard(target)));
    wrap.append(list, emptyTable(), ...notes.map((text) => el("p", { className: "cb-note" }, text)));
    return wrap;
  }

  /** Latest run per target, in the order targets first appear. */
  function latestByTarget(runs) {
    const latest = new Map();
    for (const run of runs) latest.set(run.target, run);
    return [...latest.values()];
  }

  /** Fetches data.json, giving up after LOAD_TIMEOUT_MS so the page never waits forever. */
  async function loadRuns() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LOAD_TIMEOUT_MS);
    try {
      const res = await fetch("data.json", { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function start() {
    const status = document.getElementById("updated");
    const box = document.getElementById("latest");
    box.dataset.loading = "fetch";
    try {
      const { runs } = await loadRuns();
      const latest = latestByTarget(runs);
      if (!latest.length) {
        status.textContent = "Not measured yet. The first run will appear here.";
        box.replaceChildren(plannedTargets());
        delete box.dataset.loading;
        return;
      }
      status.textContent = `${latest.length} ${latest.length === 1 ? "target" : "targets"} · latest run ${day(runs[runs.length - 1].started_at)}`;
      const list = el("ul", { className: "cb-targets" });
      latest.forEach((run) => list.append(card(run)));
      box.replaceChildren(list);
      delete box.dataset.loading;
    } catch (error) {
      delete box.dataset.loading;
      const slow = error && error.name === "AbortError";
      status.textContent = slow ? "The results are taking too long to load." : "The results could not be loaded.";
      box.replaceChildren(empty(
        slow ? "Still loading" : "Could not load the results",
        "Reload the page to try again, or read the raw records in the repository.",
      ));
    }
  }

  window.CB = { latestByTarget };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
