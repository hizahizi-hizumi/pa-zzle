import { type CSSProperties, type ReactNode, useState } from "react";
import { isSmallKotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import type { WorldId } from "@/games/kotoba-ate/ui/prototype/world";

type WorldCellProps = {
  world: WorldId;
  kana: string;
  mark?: KotobaAteMark;
  pendingRomaji: string;
  tone: string;
  revealStartMs: number;
  row: number;
  col: number;
  label: string;
  overlay?: ReactNode;
};

// 手で引いた線に見えるよう、少し崩した丸と三角。
const CIRCLE =
  "M82 5C50 3 34 22 34 50C34 78 54 96 82 95C110 94 127 74 126 48C125 22 106 4 74 8";
const TRIANGLE = "M80 5L29 92L133 93L78 3";
const STRIKE = "M30 52L130 46";

function Drawing({ world, mark }: { world: WorldId; mark: KotobaAteMark }) {
  const paths =
    world === "chalk"
      ? { exact: [CIRCLE], elsewhere: [TRIANGLE], absent: [] }
      : world === "press"
        ? { exact: [], elsewhere: [CIRCLE], absent: [STRIKE] }
        : null;
  if (paths === null || paths[mark].length === 0) {
    return null;
  }
  return (
    <svg className="ka-draw" viewBox="0 0 160 100" aria-hidden="true">
      {paths[mark].map((d) => (
        <path key={d} d={d} pathLength={1} />
      ))}
    </svg>
  );
}

export function WorldCell({
  world,
  kana,
  mark,
  pendingRomaji,
  tone,
  revealStartMs,
  row,
  col,
  label,
  overlay,
}: WorldCellProps) {
  const [shown, setShown] = useState({ kana, mark, entering: false });
  if (shown.kana !== kana || shown.mark !== mark) {
    setShown({
      kana,
      mark,
      entering: shown.mark === undefined && mark !== undefined,
    });
  }
  const text = kana === "" ? pendingRomaji : kana;
  const small = isSmallKotobaAteKana(kana) || undefined;
  return (
    <span
      role="img"
      aria-label={label}
      className="ka-cell"
      data-tone={tone}
      data-mark={mark}
      data-empty={text === "" || undefined}
      data-entering={shown.entering || undefined}
      style={
        {
          "--d": `${revealStartMs}ms`,
          "--row": row,
          "--col": col,
        } as CSSProperties
      }
    >
      <span className="ka-base" key={text}>
        <span
          className="ka-g"
          data-small={small}
          data-tentative={kana === "" || undefined}
        >
          {text}
        </span>
      </span>
      {mark === undefined ? null : (
        <span className="ka-face" data-mark={mark}>
          <i className="ka-spot" />
          <span className="ka-g" data-small={small}>
            {kana}
          </span>
          <Drawing world={world} mark={mark} />
        </span>
      )}
      {overlay}
    </span>
  );
}
