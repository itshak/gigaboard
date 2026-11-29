// ABBA/BAAB: compare each adjacent pair, keeping both ratios visible.
import { appendFileSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2];
if (!root) throw new Error("Expected paired-results directory");
const rounds = readdirSync(root).filter((name) => /^[1-4]-(before|after)$/.test(name)).sort();
const order = rounds.map((name) => name.split("-")[1]).join(",");
if (!["before,after,after,before", "after,before,before,after"].includes(order)) {
  throw new Error(`Expected ABBA or BAAB, got ${order}`);
}

function readRound(name) {
  const read = (file) => JSON.parse(readFileSync(join(root, name, file), "utf8"));
  const model = read("model.json");
  const browser = read("competitive-summary.json");
  const values = new Map();
  const add = (key, value) => {
    if (values.has(key)) throw new Error(`Duplicate workload: ${key}`);
    if (!Number.isFinite(value) || value < 0) throw new Error(`Invalid timing: ${key}`);
    values.set(key, value);
  };
  for (const item of model.results) add(`core: ${item.name}`, item.medianNs);
  for (const item of browser.rows) {
    // Grid legacy summary has one row per repeat, unlike other workloads.
    const key = `browser: ${item.scenario} (${item.rate}x)`;
    if (item.scenario === "8-board grid task duration / update") continue;
    if (item.library !== "gigaboard") continue;
    add(key, item.p50);
  }
  for (const rate of [1, 4]) {
    const grid = browser.rows
      .filter((r) => r.library === "gigaboard" && r.rate === rate &&
        r.scenario === "8-board grid task duration / update")
      .map((r) => r.p50).sort((a, b) => a - b);
    if (grid.length !== 3) throw new Error("Expected three grid repeats");
    add(`browser: 8-board grid task duration / update (${rate}x)`, grid[1]);
    const diagnostic = browser.diagnostics.find((r) => r.library === "gigaboard" && r.rate === rate);
    if (!diagnostic || diagnostic.firstCheckCompleted !== diagnostic.count || diagnostic.count !== 60) {
      throw new Error("Incomplete isolated grid validation");
    }
  }
  return values;
}

const values = rounds.map(readRound);
const keys = [...values[0].keys()].sort();
for (const map of values) {
  if (map.size !== keys.length || keys.some((key) => !map.has(key))) {
    throw new Error("Paired workload coverage differs");
  }
}
const beforeFirst = rounds[0].endsWith("-before");
const ratios = keys.map((workload) => {
  const samples = values.map((map) => map.get(workload));
  const pair = (before, after) => before > 0 && after > 0 ? before / after : null;
  const first = beforeFirst ? pair(samples[0], samples[1]) : pair(samples[1], samples[0]);
  const second = beforeFirst ? pair(samples[3], samples[2]) : pair(samples[2], samples[3]);
  return {
    workload, samples, first, second,
    geometricMean: first === null || second === null ? null : Math.sqrt(first * second),
  };
});
const format = (value) => value === null ? "n/a" : value.toFixed(3);
const md = [
  "## Counterbalanced paired comparison",
  "",
  `Order: ${order}. Speedup = baseline / candidate; larger is faster.`,
  "",
  "| Workload | Pair 1 | Pair 2 | Geometric mean |",
  "|---|---:|---:|---:|",
  ...ratios.map((r) => `| ${r.workload} | ${format(r.first)} | ${format(r.second)} | ${format(r.geometricMean)} |`),
  "",
  "Two pairs are diagnostics, not a statistical confidence interval. Opposite-direction results remain inconclusive.",
  "",
].join("
");
writeFileSync(join(root, "paired-summary.json"), JSON.stringify({ rounds, ratios }, null, 2) + "
");
writeFileSync(join(root, "paired-summary.md"), md);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
console.log(md);
