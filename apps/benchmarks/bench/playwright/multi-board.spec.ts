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
    expect(await page.evaluate(() => window.__controlledBench__!.placement())).toBe(
      initial.split(" ")[0],
    );
    const runs = [];
    for (const rate of [1, 4]) {
      await cdp.send("Emulation.setCPUThrottlingRate", { rate });
      const samples = [];
      for (let repeat = 0; repeat < 4; repeat++) {
        await page.evaluate((fen) => window.__controlledBench__!.update(fen), initial);
        const before = await task();
        await page.evaluate(async (fens) => {
          const board = window.__controlledBench__!;
          for (const fen of fens) {
            await board.update(fen);
            await new Promise<void>((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            );
            if (board.placement() !== fen.split(" ")[0]) throw new Error("Incorrect grid position");
          }
        }, positions);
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
