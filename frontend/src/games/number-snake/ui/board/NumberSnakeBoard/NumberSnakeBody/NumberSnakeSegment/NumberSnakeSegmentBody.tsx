import type { BodySegment } from "@/games/number-snake/ui/board/NumberSnakeBoard/body-shape";

type NumberSnakeSegmentBodyProps = {
  segment: BodySegment;
  layer: "outline" | "face";
  width: number;
};

/**
 * 節の胴を、親の塗りと線の色で描く。
 * 半分ずつの胴と、両側へつながった節のまん中の丸みは、胴が伸びる間だけ見せる。
 */
export function NumberSnakeSegmentBody({
  segment: { number, center, body, end },
  layer,
  width,
}: NumberSnakeSegmentBodyProps) {
  const halves = [
    { side: "before", half: body?.beforeHalf },
    { side: "after", half: body?.afterHalf },
  ] as const;
  const bends = halves.every(({ half }) => half);
  const { x, y } = body?.middle ?? center;
  return (
    <>
      {body && (
        <path
          data-body={number}
          d={layer === "outline" ? body.outlinePath : body.path}
          fill="none"
          strokeWidth={width}
        />
      )}
      {halves.map(
        ({ side, half }) =>
          half && (
            <path
              key={side}
              data-body-half={`${number}-${side}`}
              d={half.path}
              pathLength={1}
              fill="none"
              strokeWidth={width}
              opacity={0}
            />
          ),
      )}
      {end === null && (
        <circle
          {...(bends && { "data-body-middle": number, opacity: 0 })}
          cx={x}
          cy={y}
          r={width / 2}
          stroke="none"
        />
      )}
    </>
  );
}
