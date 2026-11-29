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
  test(`isolated grid — ${library}`, async ({ page }, info) => {
    await page.goto(`/controlled.html?library=${library}&boards=8`);
    await page.waitForFunction(() => window.__controlledBench__ || window.__controlledError__);
    expect(await page.evaluate(() => window.__controlledError__)).toBeUndefined();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Performance.enable");
    const task = async () => {
      const result = await cdp.send("Performance.getMetrics");
      const value = result.metrics.find((metric) => metric.name === "TaskDuration")?.value;
      if (value === undefined) throw new Error("Missing TaskDuration");
      return value * 1000;
    };

    const update = (fen: string) =>
      page.evaluate(async (target) => {
        const board = window.__controlledBench__!;
        await board.update(target);
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
      }, fen);
    const validate = (fen: string) =>
      page.evaluate((target) => {
        try {
          const actual = window.__controlledBench__!.placement();
          return actual === target.split(" ")[0] ? null : `Wrong placement: ${actual}`;
        } catch (error) {
          return String(error);
        }
      }, fen);

    const runs = [];
    for (const rate of [1, 4]) {
      await cdp.send("Emulation.setCPUThrottlingRate", { rate });
      for (let repeat = 0; repeat < 4; repeat++) {
        await update(initial);
        await expect.poll(() => validate(initial)).toBeNull();
        const samples = [];
        for (const fen of positions) {
          const start = await task();
          await update(fen);
          const afterUpdate = await task();
          const firstError = await validate(fen);
          const afterValidation = await task();
          // Do not silently count a late position as a completed update.
          // Validate it eventually, but mark the initial measurement as
          // incomplete so the summary cannot rank it as settled work.
          if (firstError !== null) {
            await expect.poll(() => validate(fen)).toBeNull();
          }
          samples.push({
            updateTaskMs: afterUpdate - start,
            validationTaskMs: afterValidation - afterUpdate,
            totalTaskMs: afterValidation - start,
            completedAtFirstCheck: firstError === null,
          });
        }
        if (repeat > 0) runs.push({ rate, repeat, samples });
      }
    }
    await info.attach(`grid-isolated-${library}.json`, {
      contentType: "application/json",
      body: JSON.stringify({ library, boards: 8, runs }, null, 2),
    });
    await page.evaluate(() => window.__controlledBench__!.destroy());
    await cdp.detach();
  });
}
