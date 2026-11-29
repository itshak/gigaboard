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
const positions = GAME_40.map(([from, to]) => {
  chess.move({ from, to });
  return chess.fen();
});

for (const library of libraries) {
  test(`controlled positions — ${library}`, async ({ page, browser }, info) => {
    const client = await page.context().newCDPSession(page);
    await client.send("Performance.enable");
    await page.goto(`/controlled.html?library=${library}`);
    await page.waitForFunction(() => window.__controlledBench__ || window.__controlledError__);
    expect(await page.evaluate(() => window.__controlledError__)).toBeUndefined();
    expect(await page.evaluate(() => window.__controlledBench__!.placement())).toBe(
      initial.split(" ")[0],
    );

    const mountMs = await page.evaluate(() => window.__controlledBench__!.mountMs);
    const runs = [];
    for (const rate of [1, 4]) {
      await client.send("Emulation.setCPUThrottlingRate", { rate });
      // First round warms imports, engines, styles and React.
      for (let repeat = 0; repeat < 4; repeat++) {
        const before = await client.send("Performance.getMetrics");
        const samples = await page.evaluate(
          async ({ initial, positions }) => {
            const board = window.__controlledBench__!;
            const results = [];
            const frame = () =>
              new Promise<void>((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
              );
            for (const fen of [initial, ...positions]) {
              const start = performance.now();
              await board.update(fen);
              const updateMs = performance.now() - start;
              await frame();
              const actual = board.placement();
              if (actual !== fen.split(" ")[0]) throw new Error(`Expected ${fen}; got ${actual}`);
              if (fen !== initial) results.push(updateMs);
            }
            return results;
          },
          { initial, positions },
        );
        const after = await client.send("Performance.getMetrics");
        const delta = (name: string) => {
          const a = after.metrics.find((m) => m.name === name)?.value;
          const b = before.metrics.find((m) => m.name === name)?.value;
          if (a === undefined || b === undefined) throw new Error(`Missing CDP metric ${name}`);
          return (a - b) * 1000;
        };
        if (repeat > 0)
          runs.push({
            rate,
            repeat,
            samples,
            taskMs: delta("TaskDuration"),
            scriptMs: delta("ScriptDuration"),
            layoutMs: delta("LayoutDuration"),
          });
      }
    }
    await info.attach(`controlled-${library}.json`, {
      contentType: "application/json",
      body: JSON.stringify({ library, browser: browser.version(), mountMs, runs }, null, 2),
    });
    await page.evaluate(() => window.__controlledBench__!.destroy());
    await client.detach();
  });
}
