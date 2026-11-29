import { expect, test } from "@playwright/test";
import { Chess } from "chess.js";
import { ALL_LIBRARIES, gotoBoard, throttleCpu } from "./lib.js";
import { GAME_40 } from "./tours.js";

const moves = GAME_40.slice(0, 17);

for (const rate of [1, 4]) {
  for (const library of ALL_LIBRARIES) {
    test(`verified moves — ${library} — ${rate}x`, async ({ page }, info) => {
      await gotoBoard(page, library);
      await throttleCpu(page, rate);
      const client = await page.context().newCDPSession(page);
      await client.send("Performance.enable");

      for (const mode of ["api", "trusted-drag"] as const) {
        await page.evaluate(async () => window.__gbBench__!.reset());
        const chess = new Chess();
        const samples: { taskMs: number; scriptMs: number; layoutMs: number }[] = [];

        for (const [from, to] of moves) {
          chess.move({ from, to });
          const expected = chess.fen().split(" ")[0];
          const before = await client.send("Performance.getMetrics");

          if (mode === "api") {
            await page.evaluate(async ([a, b]) => window.__gbBench__!.playMove(a!, b!), [from, to]);
          } else {
            const centres = await page.evaluate(
              ([a, b]) => {
                const bench = window.__gbBench__!;
                return [bench.squareCentre(a!), bench.squareCentre(b!)] as const;
              },
              [from, to],
            );
            const [src, dst] = centres;
            if (src === null || dst === null) throw new Error("Missing square centre");
            await page.mouse.move(src.x, src.y);
            await page.mouse.down();
            await page.mouse.move(dst.x, dst.y, { steps: 12 });
            await page.mouse.up();
          }

          // Refuse to measure no-op / rejected moves as successful work.
          await expect
            .poll(() => page.evaluate(() => window.__gbBench__!.position()))
            .toBe(expected);
          await page.evaluate(
            () =>
              new Promise<void>((resolve) => {
                requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
              }),
          );
          const after = await client.send("Performance.getMetrics");
          // Validate rendered pieces after the measured interval.
          if (library === "ultra") {
            const dom = await page.evaluate(() => {
              const board = document.querySelector<HTMLElement>("#bench-board")!;
              const bounds = board.getBoundingClientRect();
              const cells = Array<string>(64).fill("");
              for (const el of board.querySelectorAll<HTMLElement>("[data-piece-square]")) {
                const rect = el.getBoundingClientRect();
                const file = Math.floor(((rect.x + rect.width / 2 - bounds.x) / bounds.width) * 8);
                const row = Math.floor(((rect.y + rect.height / 2 - bounds.y) / bounds.height) * 8);
                const i = row * 8 + file;
                if (file < 0 || file > 7 || row < 0 || row > 7 || cells[i])
                  throw new Error("Invalid rendered square");
                const square = String.fromCharCode(97 + file) + (8 - row);
                if (square !== el.dataset["pieceSquare"])
                  throw new Error("Incorrect piece geometry");
                if (getComputedStyle(el).opacity !== "1")
                  throw new Error("Piece left dimmed after drag");
                cells[i] = " PNBRQKpnbrqk"[Number(el.dataset["pieceCell"])] ?? "";
              }
              return cells;
            });
            expect(dom).toEqual(
              chess
                .board()
                .flat()
                .map((p) => (p ? (p.color === "w" ? p.type.toUpperCase() : p.type) : "")),
            );
          }
          const delta = (name: string) => {
            const a = after.metrics.find((m) => m.name === name)?.value;
            const b = before.metrics.find((m) => m.name === name)?.value;
            if (a === undefined || b === undefined) throw new Error(`Missing CDP metric ${name}`);
            return (a - b) * 1000;
          };
          samples.push({
            taskMs: delta("TaskDuration"),
            scriptMs: delta("ScriptDuration"),
            layoutMs: delta("LayoutDuration"),
          });
        }
        await info.attach(`verified-${library}-${rate}x-${mode}.json`, {
          body: JSON.stringify({ library, rate, mode, samples }, null, 2),
          contentType: "application/json",
        });
      }
      await client.detach();
    });
  }
}
