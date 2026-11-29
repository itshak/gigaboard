import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { arch, cpus, platform, release } from "node:os";

const path = "bench-results/playwright-report.json";
if (!existsSync(path)) throw new Error("Missing Playwright report");
const report = JSON.parse(readFileSync(path, "utf8"));
const rows = [];
const diagnostics = [];
function percentile(values, fraction) {
  if (!values.length) throw new Error("Missing samples");
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * fraction) - 1];
}
function walk(suite) {
  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests ?? []) {
      for (const result of test.results ?? []) {
        if (result.status !== "passed") continue;
        for (const a of result.attachments ?? []) {
          if (!a.name.match(/^(controlled|verified|lifecycle|grid|animation)-.*\.json$/)) continue;
          const data = JSON.parse(a.body ? Buffer.from(a.body, "base64").toString("utf8") : readFileSync(a.path, "utf8"));
          if (a.name.startsWith("animation-")) {
            for (const rate of [1, 4]) {
              const samples = data.runs.filter(r => r.rate === rate).flatMap(r => r.samples);
              for (const [field, scenario] of [["elapsedMs", "120ms animation verified settling"], ["taskMs", "120ms animation task incl. validation"]]) {
                const values = samples.map(s => s[field]);
                rows.push({ library: data.library, rate, scenario, count: values.length, p50: percentile(values, .5), p95: percentile(values, .95) });
              }
            }
          } else if (a.name.startsWith("grid-isolated-")) {
            for (const rate of [1, 4]) {
              const samples = data.runs.filter(r => r.rate === rate).flatMap(r => r.samples);
              const completed = samples.filter(s => s.completedAtFirstCheck);
              const completion = completed.length / samples.length;
              // A completed-at-first-check rate below 100% is diagnostic
              // only, not a comparable settled-update timing.
              for (const [field, scenario] of [
                ["updateTaskMs", "8-board two-frame update task (excl. validation)"],
                ["validationTaskMs", "8-board validation task (separate diagnostic)"],
                ["totalTaskMs", "8-board two-frame update + validation task"],
              ]) {
                if (completion !== 1) continue;
                const values = completed.map(s => s[field]);
                rows.push({ library: data.library, rate, scenario, count: values.length, p50: percentile(values, .5), p95: percentile(values, .95) });
              }
              diagnostics.push({ library: data.library, rate, firstCheckCompleted: completed.length, count: samples.length });
            }
          } else if (a.name.startsWith("grid-")) {
            for (const run of data.runs) {
              rows.push({ library: data.library, rate: run.rate, scenario: "8-board grid task duration / update", count: run.samples.length, p50: percentile(run.samples, .5), p95: percentile(run.samples, .95) });
            }
          } else if (a.name.startsWith("lifecycle-")) {
            for (const [scenario, samples] of Object.entries(data.samples)) {
              rows.push({ library: data.library, rate: 1, scenario: "lifecycle " + scenario + " task duration", count: samples.length, p50: percentile(samples, .5), p95: percentile(samples, .95) });
            }
          } else if (data.runs) {
            for (const rate of [1, 4]) {
              const runs = data.runs.filter(r => r.rate === rate);
              const samples = runs.flatMap(r => r.samples);
              rows.push({ library: data.library, rate, scenario: "controlled API completion", count: samples.length, p50: percentile(samples, .5), p95: percentile(samples, .95) });
              const tasks = runs.map(r => r.taskMs / r.samples.length);
              rows.push({ library: data.library, rate, scenario: "controlled task duration / position", count: tasks.length, p50: percentile(tasks, .5), p95: percentile(tasks, .95) });
            }
          } else {
            const samples = data.samples.map(r => r.taskMs);
            rows.push({ library: ({ ultra: "gigaboard", cg: "chessground", rcb: "react-chessboard" })[data.library] ?? data.library, rate: data.rate, scenario: data.mode + " task duration", count: samples.length, p50: percentile(samples, .5), p95: percentile(samples, .95) });
          }
        }
      }
    }
  }
  for (const child of suite.suites ?? []) walk(child);
}
for (const suite of report.suites ?? []) walk(suite);
const env = { os: platform(), arch: arch(), release: release(), cpu: cpus()[0]?.model, node: process.version, sha: process.env.GITHUB_SHA };
writeFileSync("bench-results/competitive-summary.json", JSON.stringify({ env, rows, diagnostics, stats: report.stats }, null, 2) + "\n");
const md = [
  "## Verified competitive benchmarks",
  "",
  `Runner: ${env.os} ${env.arch} — ${env.cpu}; Node ${env.node}`,
  "",
  "| Scenario | CPU slowdown | Library | Samples | Median (ms) | p95 (ms) |",
  "|---|---:|---|---:|---:|---:|",
  ...rows.sort((a,b) => a.scenario.localeCompare(b.scenario) || a.rate - b.rate || a.p50 - b.p50).map(r => `| ${r.scenario} | ${r.rate}x | ${r.library} | ${r.count} | ${r.p50.toFixed(3)} | ${r.p95.toFixed(3)} |`),
  "",
  ...diagnostics.map(d => `Isolated grid completion: ${d.library} ${d.rate}x — ${d.firstCheckCompleted}/${d.count} positions verified at first check.`),
  "",
  "Isolated grid task timings exclude the explicit placement read from the update interval. Validation can itself force layout; report its task cost separately and retain the combined result. Two frames are not a direct presentation-latency measurement. The adapters' verification methods differ. Incomplete first-check workloads are not ranked.",
  "",
  "Compare only within the same scenario, CPU slowdown and runner. API completion is not paint latency. Missing or failed workloads are not ranked. Headless Chromium results do not establish native WebView or 120 Hz performance.",
  "",
].join("\n");
writeFileSync("bench-results/competitive-summary.md", md);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
console.log(md);
if (!rows.length) throw new Error("No successful competitive samples");
