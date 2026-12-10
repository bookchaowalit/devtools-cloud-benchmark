// Cloud Benchmark Lab page: reads data.json and shows the latest passing run per target as a card,
// or, before the first run, the planned targets with their setup and how runs start.
(function () {
  const REPO = "https://github.com/bookchaowalit/devtools-cloud-benchmark";
  // Planned targets, as set in runner/targets.py and the README. Shown as cards while nothing is published.
  const PLANNED = [
    { name: "Railway", adr: "ADR-0003-railway.md", size: "Usage-based, 1 replica", artifact: "Builds the Dockerfile itself", idle: "Stays on" },
    { name: "Render", adr: "ADR-0004-render.md", size: "Starter: 0.5 CPU, 512 MB", artifact: "Same image, by digest", idle: "Stays on" },
    { name: "Fly.io", adr: "ADR-0005-fly.md", size: "shared-cpu-1x, 512 MB", artifact: "Same image, by digest", idle: "Scales to zero" },
    { name: "Google Cloud Run", adr: "ADR-0006-cloud-run.md", size: "1 vCPU, 512 MiB, max 1", artifact: "Same image, by digest", idle: "Scales to zero" },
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
    const head = el("div", { className: "cb-target-head" });
    head.append(el("h3", {}, target.name), el("span", { className: "cb-pending" }, "Not measured yet"));
    const dl = el("dl", { className: "cb-setup" });
    for (const [label, value] of [["Region", "Singapore"], ["Size", target.size], ["Image", target.artifact], ["When idle", target.idle]]) {
      const row = el("div");
      row.append(el("dt", {}, label), el("dd", {}, value));
      dl.append(row);
    }
    const link = el("a", { className: "cb-run", href: `${REPO}/blob/main/docs/adr/${target.adr}` }, `Why ${target.name} (ADR)`);
    li.append(head, dl, link);
    return li;
  }

  function plannedTargets() {
    const wrap = el("div", { className: "cb-planned" });
    const note = el("p", { className: "cb-note" },
      "Each target is deployed, measured and deleted by hand, one run at a time, because every run uses paid cloud resources for a few minutes. A target gets numbers here only after a full run passes the contract.");
    const list = el("ul", { className: "cb-targets" });
    PLANNED.forEach((target) => list.append(plannedCard(target)));
    wrap.append(list, note);
    return wrap;
  }

  /** Latest run per target, in the order targets first appear. */
  function latestByTarget(runs) {
    const latest = new Map();
    for (const run of runs) latest.set(run.target, run);
    return [...latest.values()];
  }

  async function start() {
    const status = document.getElementById("updated");
    const box = document.getElementById("latest");
    try {
      const res = await fetch("data.json");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { runs } = await res.json();
      const latest = latestByTarget(runs);
      if (!latest.length) {
        status.textContent = `No published runs yet. ${PLANNED.length} targets are set up and waiting for their first run.`;
        box.replaceChildren(plannedTargets());
        return;
      }
      status.textContent = `${latest.length} ${latest.length === 1 ? "target" : "targets"} · latest run ${day(runs[runs.length - 1].started_at)}`;
      const list = el("ul", { className: "cb-targets" });
      latest.forEach((run) => list.append(card(run)));
      box.replaceChildren(list);
    } catch (error) {
      status.textContent = "The results could not be loaded.";
      box.replaceChildren(empty("Could not load the results", `${error.message}. Reload the page, or read the raw records in the repository.`));
    }
  }

  window.CB = { latestByTarget };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
