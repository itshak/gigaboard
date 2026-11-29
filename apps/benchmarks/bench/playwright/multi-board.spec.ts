import { expect, test } from "@playwright/test";
import { Chess } from "chess.js";
import type { ControlledLibrary } from "../../src/controlled.js";
import { GAME_40 } from "./tours.js";

const libraries: ControlledLibrary[] = [
  "gigaboard",
  "chessground",
  "react-chessboard",
  "lightsquare",
  "cm-chessboard",
  "chessiro",
  "ultrachess",
];
const chess = new Chess();
const initial = chess.fen();
const positions = GAME_40.slice(0, 20).map(([from, to]) => {
  chess.move({ from, to });
  return chess.fen();
});

for (const library of libraries) {
  test(`controlled grid — ${library}`, async ({ page }, info) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Performance.enable");
    const task = async () => {
      const metrics = await cdp.send("Performance.getMetrics");
      const value = metrics.metrics.find((m) => m.name === "TaskDuration")?.value;
      if (value === undefined) throw new Error("Missing TaskDuration");
      return value * 1000;
    };
    const beforeMount = await task();
    await page.goto(`/controlled.html?library=${library}&boards=8`);
    await page.waitForFunction(() => window.__controlledBench__ || window.__controlledError__);
    expect(await page.evaluate(() => window.__controlledError__)).toBeUndefined();
    const mountTaskMs = (await task()) - beforeMount;
    await expect
      .poll(async () =>
        page.evaluate(() => {
          try {
            return window.__controlledBench__!.placement();
          } catch (error) {
            return String(error);
          }
        }),
      )
      .toBe(initial.split(" ")[0]);
    const runs = [];
    for (const rate of [1, 4]) {
      await cdp.send("Emulation.setCPUThrottlingRate", { rate });
      const samples = [];
      for (let repeat = 0; repeat < 4; repeat++) {
        // Verify the reset outside the measured interval. Some React
        // adapters schedule their actual piece update in passive effects.
        // For measured positions, the complete settling work is included
        // in TaskDuration. Never accept a stale or partially updated board.
        const replay = async (fens: string[]) =>
          page.evaluate(async (positionsToPlay) => {
            const board = window.__controlledBench__!;
            for (const fen of positionsToPlay) {
              await board.update(fen);
              const expected = fen.split(" ")[0];
              const frame = () =>
                new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
              await frame();
              await frame();
              const deadline = performance.now() + 5000;
              let lastError = "";
              for (;;) {
                try {
                  const actual = board.placement();
                  if (actual === expected) break;
                  lastError = `Expected ${expected}, got ${actual}`;
                } catch (error) {
                  lastError = String(error);
                }
                if (performance.now() >= deadline) {
                  throw new Error(`Grid did not settle for ${fen}: ${lastError}`);
                }
                await frame();
              }
            }
          }, fens);
        await replay([initial]);
        const before = await task();
        await replay(positions);
        const elapsed = (await task()) - before;
        if (repeat > 0) samples.push(elapsed / positions.length);
      }
      runs.push({ rate, samples });
    }
    await page.evaluate(() => window.__controlledBench__!.destroy());
    await info.attach(`grid-${library}.json`, {
      contentType: "application/json",
      body: JSON.stringify({ library, boards: 8, mountTaskMs, runs }, null, 2),
    });
    await cdp.detach();
  });
}
