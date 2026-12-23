import type { Make24WorldCard } from "@/games/make-24/ui/worlds/world-contract";
import { tableColors } from "@/games/make-24/ui/worlds/world-f/table-colors";

/** ペンで書く字。高さ16の中を通る線と、次の字までの幅。 */
const penStrokes: Record<string, { width: number; path: string }> = {
  "0": {
    width: 10,
    path: "M5.4 .7C1.8 .6 .6 5 .6 8.4C.6 12.4 2 15.4 4.9 15.4C8.2 15.4 9.4 11.6 9.4 7.8C9.4 3.6 8 .7 4.8 .8",
  },
  "1": { width: 5.4, path: "M.6 3.8C2.2 3 3.4 2 4.4 .7L4.1 15.4" },
  "2": {
    width: 10,
    path: "M1 4.3C1.2 1.8 2.9 .6 5 .6C7.4 .6 8.9 2 8.8 4.4C8.7 7.6 4.4 11 .8 15C3.6 14.5 6.6 14.7 9.6 15.1",
  },
  "3": {
    width: 9.8,
    path: "M1.2 2.4C2.4 1.1 3.8 .6 5.2 .6C7.4 .6 8.7 1.8 8.6 3.8C8.5 6 6.6 7.3 3.8 7.4C7 7.3 9.2 8.8 9.2 11.2C9.2 13.8 7.2 15.5 4.6 15.5C2.8 15.5 1.4 14.8 .6 13.5",
  },
  "4": {
    width: 10.2,
    path: "M6.2 .6C4.6 4.2 2.8 7.4 .6 10.6C3.6 10.3 6.8 10.3 9.8 10.5M7.2 6.4L6.9 15.5",
  },
  "5": {
    width: 10,
    path: "M8.9 .8L2.4 1.1L1.6 7.3C2.8 6.4 4 6 5.1 6C7.7 6 9.3 7.8 9.3 10.4C9.3 13.5 7.3 15.5 4.5 15.5C2.8 15.5 1.5 14.8 .6 13.6",
  },
  "6": {
    width: 9.8,
    path: "M7.8 .6C3.8 2.4 1 6.4 .9 10.6C.9 13.6 2.5 15.5 5 15.5C7.5 15.5 9.2 13.7 9.2 11.2C9.2 8.8 7.6 7.2 5.4 7.2C3.2 7.2 1.4 8.6 .9 11",
  },
  "7": {
    width: 9.6,
    path: "M.7 1.3C3.4 1.5 6.4 1.3 9.2 .8C6.4 5.4 4.6 10 3.8 15.5",
  },
  "8": {
    width: 10,
    path: "M8.2 2.9C7.6 1.4 6.4 .6 4.9 .6C2.9 .6 1.6 1.9 1.6 3.8C1.6 8 9.2 7.6 9.2 11.8C9.2 14.1 7.4 15.5 5 15.5C2.5 15.5 .8 14 .8 11.7C.8 7.8 8.4 7.4 8.4 3.9C8.4 3.5 8.3 3.2 8.2 2.9",
  },
  "9": {
    width: 9.6,
    path: "M8.8 4.8C8.6 2.2 7.2 .6 5 .6C2.6 .6 .8 2.4 .8 4.9C.8 7.3 2.4 8.9 4.6 8.9C6.8 8.9 8.6 7.2 8.8 4.8C8.9 8.6 8.2 12 6.8 15.5",
  },
  "+": { width: 10, path: "M5 4.2L4.9 12.9M.8 8.6L9.2 8.4" },
  "−": { width: 9.4, path: "M.7 8.7L8.8 8.4" },
  "×": { width: 9, path: "M1.2 5L7.9 12.1M7.8 4.9L1.1 12.3" },
  "÷": { width: 10, path: "M.8 8.7L9.2 8.4M5 4.4V4.5M4.9 12.6V12.7" },
  "(": { width: 4.2, path: "M3.6 -.8C.2 3.8 .2 12.4 3.6 17" },
  ")": { width: 4.2, path: "M.6 -.8C4 3.8 4 12.4 .6 17" },
};

/** 上の札の右上に置く記号のチップに、数が重ならない幅（札の真ん中から右へ）。 */
const CLEAR_OF_CHIP = 11;
const NUMBER_HEIGHT = 12.6;
const NUMBER_MAX_WIDTH = 31;

const LETTER_GAP = 2.5;
const LINE_HEIGHT = 16;

function placeStrokes(text: string) {
  let x = 0;
  const strokes = Array.from(text).flatMap((letter) => {
    const stroke = penStrokes[letter];
    if (!stroke) {
      return [];
    }
    const placed = { x, path: stroke.path };
    x += stroke.width + LETTER_GAP;
    return [placed];
  });
  return { strokes, width: Math.max(x - LETTER_GAP, 1) };
}

type PenLineProps = {
  /** `0-9 + − × ÷ ( )` の文。 */
  text: string;
  /** 字の高さ（cqw）。 */
  height: number;
  /** 収める幅（cqw）。はみ出すときは字ごと縮める。 */
  maxWidth: number;
  /** 線の太さ（字の高さ16に対して）。 */
  weight: number;
};

function PenLine({ text, height, maxWidth, weight }: PenLineProps) {
  const { strokes, width } = placeStrokes(text);
  const size = Math.min(height / LINE_HEIGHT, maxWidth / width);
  return (
    <svg
      viewBox={`0 0 ${width} ${LINE_HEIGHT}`}
      aria-hidden="true"
      className="block overflow-visible"
      style={{
        width: `${width * size}cqw`,
        height: `${LINE_HEIGHT * size}cqw`,
      }}
      fill="none"
      stroke={tableColors.pen}
      strokeWidth={weight}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {strokes.map(({ x, path }) => (
        <path key={x} d={path} transform={`translate(${x} 0)`} />
      ))}
    </svg>
  );
}

export function PenExpression({ text }: { text: string }) {
  return <PenLine text={text} height={5.1} maxWidth={43} weight={2.1} />;
}

/** できた数。分数は分子と分母を横線で分ける。 */
export function PenNumber({ value }: { value: Make24WorldCard["value"] }) {
  const { numerator, denominator } = value;
  const magnitude = String(Math.abs(numerator));
  const sign = numerator < 0;
  if (denominator === 1) {
    const text = sign ? `−${magnitude}` : magnitude;
    const width = Math.min(
      (placeStrokes(text).width * NUMBER_HEIGHT) / LINE_HEIGHT,
      NUMBER_MAX_WIDTH,
    );
    return (
      <span
        className="block"
        style={{
          translate: `${Math.min(0, CLEAR_OF_CHIP - width / 2)}cqw 0`,
        }}
      >
        <PenLine
          text={text}
          height={NUMBER_HEIGHT}
          maxWidth={NUMBER_MAX_WIDTH}
          weight={2.2}
        />
      </span>
    );
  }
  const half = { height: 6.5, maxWidth: 26, weight: 2.5 };
  return (
    <span className="flex items-center gap-[2.4cqw]">
      {sign && <PenLine text="−" {...half} height={7.6} />}
      <span className="flex flex-col items-center gap-[1cqw] *:shrink-0">
        <PenLine text={magnitude} {...half} />
        <span
          className="h-[0.9cqw] w-full rounded-full"
          style={{ backgroundColor: tableColors.pen }}
        />
        <PenLine text={String(denominator)} {...half} />
      </span>
    </span>
  );
}
