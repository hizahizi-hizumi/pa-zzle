import { getBoardUnit, V } from "@/games/number-snake/ui/board/board-geometry";
import type { BodySegment } from "@/games/number-snake/ui/board/NumberSnakeBoard/body-shape";
import type { SegmentKind } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeBody/NumberSnakeSegment";

const R = 28;
const LINE = 11;

export function ThinSnake({
  size,
  segments,
  getKind,
  marked,
}: {
  size: number;
  segments: readonly BodySegment[];
  getKind: (number: number) => SegmentKind;
  marked: readonly number[];
}) {
  const unit = getBoardUnit(size);
  const byNumber = new Map(segments.map((s) => [s.number, s]));
  const lines = segments.flatMap(({ number, center, body }) => {
    const next = byNumber.get(number + 1);
    return body?.afterHalf && next
      ? [`M${center.x} ${center.y}L${next.center.x} ${next.center.y}`]
      : [];
  });
  return (
    <>
      <path d={lines.join("")} stroke="var(--play-fixed)" strokeWidth={LINE} />
      {segments.map(({ number, center, end, cellIndex }) => {
        const isMarked = marked.includes(cellIndex);
        const scale = isMarked ? (V === "t" ? 1.55 : 1.28) : 1;
        const kind = getKind(number);
        const face =
          kind === "own"
            ? "var(--play-touch)"
            : kind === "separated-own"
              ? "var(--play-wrong)"
              : "var(--play-fixed)";
        return (
          <g
            key={number}
            data-segment={number}
            style={{ transformOrigin: `${center.x}px ${center.y}px` }}
          >
            <g
              className="transition-[scale] duration-200 motion-reduce:transition-none"
              style={{ scale, transformOrigin: `${center.x}px ${center.y}px` }}
            >
              {kind === "separated-given" && (
                <>
                  <circle
                    cx={center.x}
                    cy={center.y}
                    r={R + unit * 4.6}
                    fill="var(--play-wrong)"
                  />
                  <circle
                    cx={center.x}
                    cy={center.y}
                    r={R + unit * 1.5}
                    fill="var(--play-touch)"
                  />
                </>
              )}
              <circle cx={center.x} cy={center.y} r={R} fill={face} />
              {isMarked && V === "r" && (
                <circle
                  cx={center.x}
                  cy={center.y}
                  r={38}
                  stroke="var(--play-own-color)"
                  strokeWidth={unit * 1.6}
                />
              )}
              {end && (
                <g
                  transform={`translate(${center.x} ${center.y}) rotate(${end.outwardAngle})`}
                >
                  {end.kind === "tail" ? (
                    <path
                      d="M0 -28C18 -28 34 -14 46 0C34 14 18 28 0 28Z"
                      fill={face}
                    />
                  ) : (
                    <>
                      <path
                        d="M0 -28C13 -28 24 -26 33 -19.5C42 -13 48.5 -8 48.5 0C48.5 8 42 13 33 19.5C24 26 13 28 0 28Z"
                        fill={face}
                      />
                      {[-1, 1].map((side) => (
                        <g
                          key={side}
                          transform={`translate(33 ${side * 11.5})`}
                        >
                          <circle r={6.5} fill="var(--play-touch)" />
                          <circle cx={1.5} r={3.4} fill="var(--play-fixed)" />
                        </g>
                      ))}
                    </>
                  )}
                </g>
              )}
            </g>
          </g>
        );
      })}
    </>
  );
}
