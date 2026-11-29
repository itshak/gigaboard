import { mkdirSync, writeFileSync } from "node:fs";
import { cpus, platform, arch, release } from "node:os";
import { performance } from "node:perf_hooks";
import { createBoardModel, createGigachessAdapter, makeArrow, makePremove } from "gigaboard/core";

const N = Number(process.env.MODEL_BENCH_ITERS ?? 100000);
const engine = createGigachessAdapter();
const model = createBoardModel(engine);
const buf = new Uint8Array(64);
const start = engine.fen();
const next = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
let checksum = 0;
model.legalFrom(12);
function measure(name, fn, iterations = N) {
  for (let i = 0; i < 5000; i++) fn(i);
  const samples = [];
  for (let run = 0; run < 7; run++) {
    const t = performance.now();
    for (let i = 0; i < iterations; i++) fn(i);
    samples.push((performance.now() - t) * 1e6 / iterations);
  }
  const sorted = [...samples].sort((a, b) => a - b);
  return { name, iterations, medianNs: sorted[3], samplesNs: samples };
}
const arrow = makeArrow(12, 28, "green");
const premove = makePremove(12, 28);
const results = [
  measure("repeated FEN read", () => { checksum += engine.fen().length; }),
  measure("readBoard start", () => { engine.readBoard(buf); checksum += buf[12]; }),
  measure("cached isLegal e2e4", () => { if (model.isLegal(12, 28)) checksum++; }),
  measure("legalMoves all", () => { checksum += engine.legalMoves().length; }, Math.min(N, 20000)),
  measure("legalMoves e2", () => { checksum += engine.legalMoves(12).length; }, Math.min(N, 20000)),
  measure("selection toggle", () => { model.selectSquare(12); model.selectSquare(null); }, Math.min(N, 20000)),
  measure("arrow toggle", () => { model.toggleArrow(arrow); model.toggleArrow(arrow); }, Math.min(N, 20000)),
  measure("premove cycle", () => { model.queuePremove(premove); model.clearPremoves(); }, Math.min(N, 20000)),
  measure("makeMove + undo", () => {
    if (model.tryMove(12, 28) === null || model.undo() === null) throw new Error("Move failed");
  }, Math.min(N, 20000)),
  measure("controlled FEN alternating", (i) => model.syncPosition({ fen: i % 2 === 0 ? next : start }), Math.min(N, 20000)),
];
// Raw EP fields exercise canonical FEN serialization after engine load,
// not merely the cached FEN read. Both no-candidate and legal EP matter.
const rawEp = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1";
const legalEp = "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1";
const probe = createGigachessAdapter();
results.push(measure("load + normalize impossible EP FEN", () => {
  probe.load(rawEp);
  checksum += probe.fen().length;
}, Math.min(N, 20000)));
results.push(measure("load + normalize legal EP FEN", () => {
  probe.load(legalEp);
  checksum += probe.fen().length;
}, Math.min(N, 20000)));
probe.load(start);
results.push(measure("game-over query opening position", () => {
  if (probe.isGameOver()) throw new Error("Unexpected terminal position");
}, Math.min(N, 20000)));
probe.dispose();
// Model commits with the typical mix of global and square listeners.
// Benchmark real callbacks rather than no-op dispatch to keep work observable.
const unsubscribeGlobals = Array.from({ length: 8 }, () =>
  model.subscribe(() => { checksum += model.getSnapshot().historyPly; }),
);
results.push(measure("subscribed global move + undo", () => {
  if (model.tryMove(12, 28) === null || model.undo() === null) throw new Error("Move failed");
}, Math.min(N, 20000)));
const unsubscribeSquares = Array.from({ length: 64 }, (_, square) =>
  model.subscribeSquare(square, () => { checksum += model.getSnapshot().board[square]; }),
);
results.push(measure("subscribed global and square move + undo", () => {
  if (model.tryMove(12, 28) === null || model.undo() === null) throw new Error("Move failed");
}, Math.min(N, 20000)));
results.push(measure("subscribed global and square controlled FEN", (i) => {
  model.syncPosition({ fen: i % 2 === 0 ? next : start });
}, Math.min(N, 20000)));
for (const unsubscribe of [...unsubscribeSquares, ...unsubscribeGlobals]) unsubscribe();
results.push(measure("controlled FEN with animation descriptor read", (i) => {
  model.syncPosition({ fen: i % 2 === 0 ? next : start });
  checksum += model.lastAnimations.length;
}, Math.min(N, 20000)));
results.push(measure("move + undo with animation descriptor reads", () => {
  if (model.tryMove(12, 28) === null) throw new Error("Move failed");
  checksum += model.lastAnimations.length;
  if (model.undo() === null) throw new Error("Undo failed");
  checksum += model.lastAnimations.length;
}, Math.min(N, 20000)));
const moveProbe = createGigachessAdapter();
results.push(measure("adapter legal pawn move + undo", () => {
  if (moveProbe.makeMove(12, 28) === null || moveProbe.undo() === null) throw new Error("Move failed");
}, Math.min(N, 20000)));
results.push(measure("adapter legal knight move + undo", () => {
  if (moveProbe.makeMove(6, 21) === null || moveProbe.undo() === null) throw new Error("Move failed");
}, Math.min(N, 20000)));
results.push(measure("adapter rejected own-piece move", () => {
  if (moveProbe.makeMove(12, 36) !== null) throw new Error("Illegal move accepted");
}, Math.min(N, 20000)));
results.push(measure("adapter rejected wrong-turn move", () => {
  if (moveProbe.makeMove(52, 36) !== null) throw new Error("Wrong-turn move accepted");
}, Math.min(N, 20000)));
moveProbe.dispose();
if (!checksum) throw new Error("Benchmark did no work");
model.dispose();
const report = { node: process.version, os: platform(), arch: arch(), release: release(), cpu: cpus()[0]?.model, checksum, results };
mkdirSync("bench-results", { recursive: true });
writeFileSync("bench-results/model.json", JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
