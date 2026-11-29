import { expect, test } from "@playwright/test";
import type { ControlledLibrary } from "../../src/controlled.js";

const libraries: ControlledLibrary[] = [
  "gigaboard",
  "chessground",
  "react-chessboard",
  "lightsquare",
  "cm-chessboard",
  "chessiro",
  "ultrachess",
];
const initial = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";

for (const library of libraries) {
  test(`controlled lifecycle — ${library}`, async ({ page }, info) => {
    await page.goto(`/controlled.html?library=${library}`);
    await page.waitForFunction(() => window.__controlledBench__ || window.__controlledError__);
    expect(await page.evaluate(() => window.__controlledError__)).toBeUndefined();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Performance.enable");
    const task = async () => {
      const metrics = await cdp.send("Performance.getMetrics");
      const value = metrics.metrics.find((m) => m.name === "TaskDuration")?.value;
      if (value === undefined) throw new Error("Missing TaskDuration");
      return value * 1000;
    };
    const samples: Record<"mount" | "resize" | "idle" | "destroy", number[]> = {
      mount: [],
      resize: [],
      idle: [],
      destroy: [],
    };
    const remainingNodes: number[] = [];
    for (let i = 0; i < 5; i++) {
      expect(await page.evaluate(() => window.__controlledBench__!.placement())).toBe(initial);
      let before = await task();
      await page.waitForTimeout(300);
      samples.idle.push((await task()) - before);
      before = await task();
      await page.evaluate(async () => {
        const host = document.getElementById("board")!;
        host.style.width = "520px";
        host.style.height = "520px";
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
      });
      samples.resize.push((await task()) - before);
      expect(await page.evaluate(() => window.__controlledBench__!.placement())).toBe(initial);
      before = await task();
      const left = await page.evaluate(async () => {
        window.__controlledBench__!.destroy();
        delete window.__controlledBench__;
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
        return document.getElementById("board")!.childElementCount;
      });
      samples.destroy.push((await task()) - before);
      remainingNodes.push(left);
      await page.evaluate(() => {
        const host = document.getElementById("board")!;
        host.replaceChildren();
        host.style.width = "400px";
        host.style.height = "400px";
      });
      before = await task();
      await page.evaluate(() => window.__controlledRemount__!());
      samples.mount.push((await task()) - before);
    }
    expect(await page.evaluate(() => window.__controlledBench__!.placement())).toBe(initial);
    await page.evaluate(() => window.__controlledBench__!.destroy());
    await info.attach(`lifecycle-${library}.json`, {
      contentType: "application/json",
      body: JSON.stringify({ library, rate: 1, samples, remainingNodes }, null, 2),
    });
    await cdp.detach();
  });
}
