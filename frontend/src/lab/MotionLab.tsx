import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router";
import {
  getMotionOption,
  type MotionOption,
  motionOptions,
  setMotionOption,
} from "@/games/motion-option";

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const all = (selector: string) => [
  ...document.querySelectorAll<HTMLElement>(selector),
];

function solve(clues: readonly number[]): number[] {
  const board = [...clues];
  const fits = (i: number, d: number) => {
    const r = Math.floor(i / 9);
    const c = i % 9;
    for (let j = 0; j < 9; j += 1) {
      const block =
        (Math.floor(r / 3) * 3 + Math.floor(j / 3)) * 9 +
        Math.floor(c / 3) * 3 +
        (j % 3);
      if ([r * 9 + j, j * 9 + c, block].some((k) => board[k] === d)) {
        return false;
      }
    }
    return true;
  };
  const go = (): boolean => {
    let best: { i: number; digits: number[] } | null = null;
    for (let i = 0; i < 81; i += 1) {
      if (board[i]) continue;
      const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => fits(i, d));
      if (!best || digits.length < best.digits.length) best = { i, digits };
    }
    if (!best) return true;
    for (const d of best.digits) {
      board[best.i] = d;
      if (go()) return true;
    }
    board[best.i] = 0;
    return false;
  };
  go();
  return board;
}

const slideMoves = [2, 7, 1, 2, 5, 8, 7, 1, 2, 4, 3, 5, 4, 2, 1, 4, 5];
/** 始まりのマスと終わりのマス。最後の1つは人が引く。 */
const shikakuDrags = [
  [0, 7],
  [8, 20],
  [13, 23],
  [24, 27],
  [28, 31],
  [32, 57],
  [34, 45],
  [38, 47],
  [50, 60],
] as const;

const labGames = [
  {
    name: "スライド",
    path: "/puzzles/slide-puzzle/play/383lfhopfp",
    async prepare() {
      const tiles = () => all('[role=group][aria-label="盤面"] button');
      const text = (tile: HTMLElement) =>
        tile.querySelector("span.relative:not([aria-hidden])")?.textContent ??
        tile.textContent;
      for (const move of slideMoves) {
        tiles()
          .find((tile) => text(tile)?.trim() === String(move))
          ?.click();
        await wait(30);
      }
    },
  },
  {
    name: "四角に切れ",
    path: "/puzzles/shikaku/play/9bp5ejflbf",
    async prepare() {
      const cells = () => all('[role=group][aria-label*="盤面"] button');
      for (const [from, to] of shikakuDrags) {
        cells()[from]?.click();
        await wait(20);
        cells()[to]?.click();
        await wait(20);
      }
    },
  },
  {
    name: "ナンプレ",
    path: "/puzzles/nanpure/play/khrtt3kthv",
    async prepare() {
      const cells = () => all('main main button[aria-label*="行"]');
      const digits = cells().map((cell) =>
        Number(cell.querySelector("[data-nanpure-digit]")?.textContent ?? 0),
      );
      const answer = solve(digits);
      const empty = digits.flatMap((digit, i) => (digit ? [] : [i]));
      const last = empty.includes(56) ? 56 : empty.at(-1)!;
      for (const i of empty.filter((cell) => cell !== last)) {
        cells()[i]?.click();
        await wait(0);
        all("button")
          .filter((key) => !key.closest("main main"))
          .find((key) => key.textContent?.trim().startsWith(String(answer[i])))
          ?.click();
        await wait(0);
      }
      cells()[last]?.click();
    },
  },
];

/** 完成の見せ方の案を切り替え、あと1手の盤面まで進める。試作のブランチだけに置く。 */
export function MotionLab() {
  const { pathname } = useLocation();
  const [option, setOption] = useState(getMotionOption);
  const [busy, setBusy] = useState(false);
  const game = labGames.find(({ path }) =>
    pathname.startsWith(path.slice(0, path.indexOf("/play/") + 1)),
  );
  const playing = game?.path === pathname;

  // 開いたら、あと1手の盤面まで進める。保存された途中の盤面には、手を重ねない。
  useEffect(() => {
    if (!game) return;
    if (!playing) {
      localStorage.removeItem("motion-ready");
      return;
    }
    if (localStorage.getItem("motion-ready") === game.path) return;
    setBusy(true);
    const timer = setTimeout(async () => {
      await game.prepare();
      localStorage.setItem("motion-ready", game.path);
      setBusy(false);
    }, 700);
    return () => clearTimeout(timer);
  }, [playing, game]);

  function choose(next: MotionOption) {
    setMotionOption(next);
    setOption(next);
    // あと1手で待っている盤面では、そのまま次の1手から新しい案で見せる。
    if (game && !playing) window.location.assign(game.path);
  }

  if (!game && pathname !== "/") return null;
  return createPortal(
    <div
      style={{
        position: "fixed",
        zIndex: 9999,
        insetInline: 0,
        top: "env(safe-area-inset-top)",
        background: "#1d2530",
        color: "#fff",
        font: "500 12px/1 sans-serif",
        touchAction: "manipulation",
      }}
    >
      <div style={{ display: "flex" }}>
        {labGames.map(({ name, path }) => (
          <a
            key={path}
            href={path}
            style={{
              flex: 1,
              padding: "8px 0",
              textAlign: "center",
              color: "inherit",
              textDecoration: path === game?.path ? "underline" : "none",
              textUnderlineOffset: 4,
            }}
          >
            {name}
          </a>
        ))}
      </div>
      {game && (
        <div style={{ display: "flex", gap: 1, background: "#566" }}>
          {motionOptions.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              disabled={busy}
              onClick={() => choose(id)}
              style={{
                flex: 1,
                padding: "9px 0",
                background: id === option ? "#fff" : "#2c3644",
                color: id === option ? "#1d2530" : "#fff",
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body,
  );
}
