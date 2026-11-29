import { expect, test } from "@playwright/test";
import { Chess } from "chess.js";
import { GAME_40 } from "./tours.js";

const libraries = ["gigaboard", "chessground", "react-chessboard"] as const;
const chess = new Chess();
const initial = chess.fen();
const positions = GAME_40.slice(0, 17).map(([from, to]) => {
  chess.move({ from, to });
  return { fen: chess.fen(), uci: from + to };
});

for (const library of libraries) {
  test(`animated positions — ${library}`, async ({ page }, info) => {
    await page.goto(`/controlled.html?library=${library}&animation=120`);
    await page.waitForFunction(() => window.__controlledBench__ || window.__controlledError__);
    expect(await page.evaluate(() => window.__controlledError__)).toBeUndefined();
    const client = await page.context().newCDPSession(page);
    await client.send("Performance.enable");
    const runs = [];
    for (const rate of [1, 4]) {
      await client.send("Emulation.setCPUThrottlingRate", { rate });
      for (let repeat = 0; repeat < 3; repeat++) {
        const samples = [];
        // Reset is itself an animated position change. Wait for actual
        // geometry instead of relying on a fixed delay or propagating a
        // transient "piece still moving" exception out of expect.poll.
        await page.evaluate(async (fen) => {
          const board = window.__controlledBench__!;
          await board.update(fen);
          let correct = 0;
          let observed = "";
          const start = performance.now();
          while (performance.now() - start < 5000) {
            await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
            try {
              observed = board.placement();
              correct = observed === fen.split(" ")[0] ? correct + 1 : 0;
            } catch (error) {
              observed = String(error);
              correct = 0;
            }
            if (correct >= 2 && performance.now() - start >= 120) return;
          }
          throw new Error(`Animated reset did not settle: ${fen}; last observation: ${observed}`);
        }, initial);
        for (const item of positions) {
          const before = await client.send("Performance.getMetrics");
          const sample = await page.evaluate(async ({ fen, uci }) => {
            const board = window.__controlledBench__!;
            const start = performance.now();
            let frames = 0;
            let unsettled = 0;
            let correct = 0;
            let observed = "";
            await board.update(fen, uci);
            while (performance.now() - start < 5000) {
              await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
              frames++;
              try {
                observed = board.placement();
                correct = observed === fen.split(" ")[0] ? correct + 1 : 0;
              } catch (error) {
                observed = String(error);
                correct = 0;
              }
              if (!correct) unsettled++;
              // Two successive exact-geometry frames, after the nominal
              // duration, protect against a transient match at startup.
              if (correct >= 2 && performance.now() - start >= 120) {
                return { elapsedMs: performance.now() - start, frames, unsettled };
              }
            }
            throw new Error(
              `Animated position never settled: ${uci} ${fen}; last observation: ${observed}`,
            );
          }, item);
          const after = await client.send("Performance.getMetrics");
          const task = (metrics: typeof before.metrics) =>
            metrics.find((m) => m.name === "TaskDuration")!.value;
          samples.push({ ...sample, taskMs: (task(after.metrics) - task(before.metrics)) * 1000 });
        }
        if (rate === 1) expect(samples.some((sample) => sample.unsettled > 0)).toBe(true);
        if (repeat > 0) runs.push({ rate, repeat, samples });
      }
    }
    await info.attach(`animation-${library}.json`, {
      contentType: "application/json",
      body: JSON.stringify({ library, durationMs: 120, runs }, null, 2),
    });
    await client.detach();
  });
}
