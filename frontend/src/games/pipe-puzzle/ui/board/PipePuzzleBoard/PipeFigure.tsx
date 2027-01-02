import type { PipeKind } from "@/games/pipe-puzzle/puzzle/pipe";

type PipeFigureProps = {
  kind: PipeKind;
};

const PIPE_WIDTH = 0.26;
const END_CAP_RADIUS = 0.2;

/** 上を向いた形。マスの一辺を1とする。 */
const pipePaths = {
  end: "M.5 0V.5",
  straight: "M.5 0V1",
  curve: "M.5 0V.25A.25 .25 0 0 0 .75 .5H1",
  tee: "M.5 0V1M.5 .5H1",
} as const satisfies Record<PipeKind, string>;

/** 色は、置いた所の字の色で決まる。 */
export function PipeFigure({ kind }: PipeFigureProps) {
  return (
    <>
      <path
        d={pipePaths[kind]}
        fill="none"
        stroke="currentColor"
        strokeWidth={PIPE_WIDTH}
      />
      {kind === "end" && (
        <circle cx={0.5} cy={0.5} r={END_CAP_RADIUS} fill="currentColor" />
      )}
    </>
  );
}
