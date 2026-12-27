import { playPartStyles } from "@/components/play-part-styles";
import type { SkyscrapersSide } from "@/games/skyscrapers/puzzle/board";
import type { SkyscrapersClueState } from "@/games/skyscrapers/puzzle/rules";
import { cn } from "@/lib/utils";

type ClueSignProps = {
  side: SkyscrapersSide;
  clue: number;
  state: SkyscrapersClueState;
  viewed: boolean;
};

const SIGN_OUTLINE = "M-11 -11H4L11 0L4 11H-11Z";
const FONT_SIZE = 17;
const DIGIT_BASELINE_OFFSET = FONT_SIZE * 0.36;

/** 札は帯の外側へ寄せ、尖った先と街の間を空ける。数字は、尖った先の分だけ札の広い側へ寄せる。 */
const signPlaces = {
  left: { x: 11, y: 13, angle: 0, labelX: 9, labelY: 13 },
  top: { x: 13, y: 11, angle: 90, labelX: 13, labelY: 9 },
  right: { x: 15, y: 13, angle: 180, labelX: 17, labelY: 13 },
  bottom: { x: 13, y: 15, angle: 270, labelX: 13, labelY: 17 },
} as const satisfies Record<SkyscrapersSide, object>;

function getFaceClassName(
  state: SkyscrapersClueState,
  viewed: boolean,
): string {
  if (state === "unmatched") {
    return cn(
      "fill-play-wrong",
      viewed && "stroke-(--city-lamp) stroke-3 [stroke-linejoin:round]",
    );
  }
  return viewed ? "fill-play-own" : playPartStyles.touch;
}

function getLabelClassName(
  state: SkyscrapersClueState,
  viewed: boolean,
): string {
  if (state === "matched") {
    return cn(
      playPartStyles.done,
      viewed ? "fill-(--city-matched-sign-ink)" : "fill-(--city-matched-ink)",
    );
  }
  return cn(
    playPartStyles.given,
    (viewed || state === "unmatched") && "fill-play-touch",
  );
}

/**
 * 外の数字。押せることと見る向きを示す、先の尖った札に載せる。合った数字は札を外して薄くし、まだ考える数字だけを明るい札で残す。
 * 見ている札は、合えば数字を薄くし、合わなければ赤い面に明るい縁を付けて、見ていることも同時に読めるようにする。
 */
export function ClueSign({ side, clue, state, viewed }: ClueSignProps) {
  const { x, y, angle, labelX, labelY } = signPlaces[side];

  function renderFace(className: string) {
    return (
      <path
        data-sign-face=""
        d={SIGN_OUTLINE}
        transform={`translate(${x} ${y}) rotate(${angle})`}
        className={className}
      />
    );
  }

  function renderLabel(className: string) {
    return (
      <text
        x={labelX}
        y={labelY + DIGIT_BASELINE_OFFSET}
        fontSize={FONT_SIZE}
        textAnchor="middle"
        className={className}
      >
        {clue}
      </text>
    );
  }

  const label = renderLabel(getLabelClassName(state, viewed));
  return (
    <svg
      aria-hidden="true"
      data-clue-sign={state}
      data-viewed={viewed || undefined}
      viewBox="0 0 26 26"
      className="block size-(--city-clue-sign) overflow-visible"
    >
      {state === "matched" && !viewed ? (
        <>
          {label}
          {/* 合った瞬間に、見えるビルを明るくする向きを示す札。動きのためだけに置き、動いていない間は見せない。 */}
          <g data-sign-lit="" opacity={0}>
            {renderFace(playPartStyles.touch)}
            {renderLabel(playPartStyles.given)}
          </g>
        </>
      ) : (
        <>
          {renderFace(getFaceClassName(state, viewed))}
          {label}
        </>
      )}
    </svg>
  );
}
