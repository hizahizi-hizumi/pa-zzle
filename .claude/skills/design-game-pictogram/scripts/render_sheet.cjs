#!/usr/bin/env node
// 候補を、今あるすべてのピクトグラムと、本番と同じ質感・板・大きさで並べた画像を書き出す。
// 使い方: node render_sheet.cjs --out <png> [--game <game> 候補の svg ...]
//   候補の差し色は、--game のゲームの色にする。
//   既定では、このスクリプトがあるリポジトリの frontend を使う。別の worktree を見るときは --root <worktree> を付ける。
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const args = process.argv.slice(2);
function takeOption(name) {
  const index = args.indexOf(name);
  if (index < 0) return undefined;
  return args.splice(index, 2)[1];
}
const out = takeOption("--out");
const root = path.resolve(
  takeOption("--root") ?? path.join(__dirname, "../../../.."),
);
const candidateGame = takeOption("--game");
if (!out) {
  console.error("--out <png> を付ける");
  process.exit(1);
}
if (args.length > 0 && !candidateGame) {
  console.error("候補を渡すときは --game <game> を付ける");
  process.exit(1);
}
const { loadPlaywright } = require(
  path.join(root, "scripts/playwright-load.cjs"),
);
const frontend = path.join(root, "frontend");

const pictogramColors = JSON.parse(
  execFileSync(
    "bun",
    [
      "-e",
      `const colors = {};
for (const file of new Bun.Glob("src/games/*/ui/*-ground-design.ts").scanSync(".")) {
  const design = Object.values(await import(process.cwd() + "/" + file)).find((value) => value?.pictogramColor);
  colors[file.split("/")[2]] = design?.pictogramColor;
}
console.log(JSON.stringify(colors));`,
    ],
    { cwd: frontend, encoding: "utf8" },
  ),
);

function readPicture(file, game, label, isCandidate) {
  const color = pictogramColors[game];
  if (color === undefined) {
    console.error(`${game} の *-ground-design.ts に、表から選んだ色が無い`);
    process.exit(1);
  }
  return { svg: fs.readFileSync(file, "utf8"), color, label, isCandidate };
}

const candidates = args.map((file) =>
  readPicture(file, candidateGame, file, true),
);
const gamesDir = path.join(frontend, "src/games");
const existing = fs
  .readdirSync(gamesDir)
  .map((game) => [game, path.join(gamesDir, game, "assets/pictogram.svg")])
  .filter(([, file]) => fs.existsSync(file))
  .map(([game, file]) => readPicture(file, game, game, false));

const material = execFileSync(
  "bun",
  [
    "build",
    "src/components/GamePictogram/pictogram-material.ts",
    "--format=esm",
  ],
  { cwd: frontend, encoding: "utf8" },
).replace(/export\s*\{[^}]*\};?/, "globalThis.createPictogram = createPictogram;");
const tokens = fs
  .readFileSync(path.join(frontend, "styles/globals.css"), "utf8")
  .match(/:root \{[\s\S]*?\n\}/)[0];

const html = `<!doctype html><meta charset="utf-8"><style>${tokens}
body{margin:0;padding:20px;background:var(--brand);font:12px sans-serif;color:var(--brand-foreground)}
h2{margin:0 0 8px;font-size:14px}
.row{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:22px}
figure{margin:0;width:112px}
figcaption{margin-top:4px;overflow-wrap:anywhere}
.plate{display:block;box-sizing:border-box;width:112px;height:112px;padding:9%;background:var(--pictogram-plate)}
.plate svg{display:block;width:100%;height:100%}
.candidate .plate{outline:3px solid var(--ring);outline-offset:2px}
.large figure,.large .plate{width:224px}
.large .plate{height:224px}
.small figure,.small .plate{width:36px;height:36px}
.small .plate{padding:0}
.small figcaption{display:none}
.gray{filter:grayscale(1)}
</style>${candidates.length > 0 ? '<h2>候補・224px</h2><div class="row large"></div>' : ""}<h2>112px</h2><div class="row"></div><h2>36px</h2><div class="row small"></div><h2>36px・白黒</h2><div class="row small gray"></div>`;

// 影の分だけ下へ伸びて見えるのを整えるなど、見た目で動かす分の余裕を持たせる。
const FIT = { min: 6, max: 94, longest: 78 };

/** 線の端と継ぎ目の形も含めて、塗られる範囲を測る。 */
function measureRanges(pictures) {
  const STEP = 0.5;
  return pictures.map(({ svg, label }) => {
    const holder = document.createElement("div");
    holder.innerHTML = svg;
    document.body.append(holder);
    const range = {
      label,
      left: Infinity,
      top: Infinity,
      right: -Infinity,
      bottom: -Infinity,
    };
    for (const shape of holder.querySelectorAll(
      '[data-tone]:not([data-tone="plate"])',
    )) {
      const toLocal = shape.transform.baseVal.consolidate()?.matrix.inverse();
      const isLine = shape.hasAttribute("stroke-width");
      if (isLine) shape.style.stroke = "#000";
      for (let x = -10; x <= 110; x += STEP) {
        for (let y = -10; y <= 110; y += STEP) {
          const point = new DOMPoint(x, y);
          const local = toLocal ? point.matrixTransform(toLocal) : point;
          const isPainted = isLine
            ? shape.isPointInStroke(local)
            : shape.isPointInFill(local);
          if (!isPainted) continue;
          range.left = Math.min(range.left, x);
          range.right = Math.max(range.right, x);
          range.top = Math.min(range.top, y);
          range.bottom = Math.max(range.bottom, y);
        }
      }
    }
    holder.remove();
    return range;
  });
}

(async () => {
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1280, height: 200 },
    deviceScaleFactor: 2,
  });
  await page.setContent(html);
  await page.addScriptTag({ content: `(() => {${material}})()` });
  await page.evaluate((pictures) => {
    for (const row of document.querySelectorAll(".row")) {
      for (const { svg, color, label, isCandidate } of pictures) {
        if (row.classList.contains("large") && !isCandidate) continue;
        const figure = document.createElement("figure");
        figure.classList.toggle("candidate", isCandidate);
        const plate = document.createElement("span");
        plate.className = "plate";
        plate.style.setProperty("--pictogram-accent", color);
        plate.append(globalThis.createPictogram(svg));
        const caption = document.createElement("figcaption");
        caption.textContent = label;
        figure.append(plate, caption);
        row.append(figure);
      }
    }
  }, [...candidates, ...existing]);
  const ranges = await page.evaluate(measureRanges, candidates);
  await page.screenshot({ path: out, fullPage: true });
  await browser.close();
  for (const { label, left, top, right, bottom } of ranges) {
    const longest = Math.max(right - left, bottom - top);
    const fits =
      Math.min(left, top) >= FIT.min &&
      Math.max(right, bottom) <= FIT.max &&
      longest >= FIT.longest;
    const range = `横 ${left.toFixed(1)}〜${right.toFixed(1)}、縦 ${top.toFixed(1)}〜${bottom.toFixed(1)}`;
    console.log(`${fits ? "OK" : "NG 大きさを 9〜91 に合わせる"} ${label} ${range}`);
  }
  console.log(path.resolve(out));
})();
