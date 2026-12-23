import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";

type TraceHintProps = {
  /** 始めのマスを含めた、右へなぞるマスの数。 */
  cellCount: number;
};

/**
 * マス幅を 1 とし、始めのマスの左上を原点にする。なぞる行のすぐ下に引く。
 * 共通の `HowToPlayTraceHint` は指と矢印を行の内側に置き、船の端の形と海の波に重なるので使わない。
 */
const ARROW = { startX: 1.42, y: 1.2, head: 0.16, stroke: 0.07 } as const;

/** 明るい霧の上で枠と矢印が1つの手がかりに見えるよう、共通の ground="light" の枠と同じ色を使う。 */
const ARROW_COLOR = "rgba(0, 0, 0, 0.7)";

export function TraceHint({ cellCount }: TraceHintProps) {
  const tip = cellCount - 0.1;
  const headBase = tip - ARROW.head;
  const headHalfWidth = ARROW.head * 0.7;
  return (
    <>
      {/* 置いてある船や海に重ならないよう、なぞるマスをまとめて外側から囲む。 */}
      <span
        className="pointer-events-none absolute inset-y-0 left-0 z-10"
        style={{ width: `${cellCount * 100}%` }}
      >
        <HowToPlayPressHint
          ground="light"
          frame="outside"
          outline="square"
          pointer="outside-corner"
          corner="bottom-left"
        />
      </span>
      <svg
        aria-hidden="true"
        data-trace-hint=""
        viewBox="0 0 1 1"
        className="pointer-events-none absolute inset-0 z-10 size-full overflow-visible"
      >
        <path
          d={`M${ARROW.startX} ${ARROW.y}H${headBase}`}
          stroke={ARROW_COLOR}
          strokeWidth={ARROW.stroke}
          strokeLinecap="round"
        />
        <path
          d={`M${tip} ${ARROW.y}L${headBase} ${ARROW.y - headHalfWidth}V${ARROW.y + headHalfWidth}Z`}
          fill={ARROW_COLOR}
          stroke={ARROW_COLOR}
          strokeWidth={ARROW.stroke / 2}
          strokeLinejoin="round"
        />
      </svg>
    </>
  );
}
