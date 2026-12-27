import { playGlyphPaths } from "@/components/play-glyphs";
import type {
  ShuttleParkingCar,
  ShuttleParkingSide,
} from "@/games/shuttle-parking/puzzle/lot";
import { SEAT_GLYPH_SCALE } from "@/games/shuttle-parking/ui/board/person-dimensions";
import { shuttleParkingColorPaints, V } from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";

type ShuttleParkingCarBodyProps = {
  car: Pick<ShuttleParkingCar, "capacity" | "color">;
  /** 出ていく側の辺。 */
  front: ShuttleParkingSide;
  /** 駐車場では定員のマス数の長さに、待機枠では枠に収まる決まった長さに描く。`lengthRatio` は、車の幅を1とした長さ。 */
  place:
    | { type: "lot" }
    | { type: "driving"; lengthRatio: number }
    | { type: "bay"; seatedCount: number };
  /** 押せる物の中に描くときは、押せる物が名前を持つので渡さない。 */
  label?: string;
};

/** 車の幅を占める1マスの長さ。 */
const CELL = 100;
/** 待機枠では定員によらず同じ大きさにし、座席の数だけを変える。 */
const BAY_LENGTH = 194;
const BODY_INSET = 6;
const FRONT_RADIUS = 30;
const REAR_RADIUS = 5;
const CABIN_TOP = 43;
const CABIN_BOTTOM_INSET = 16.5;
const maxSeatRadii = { lot: 22, driving: 22, bay: 21.1 } as const;
/** 席の数を数えられるよう、隣の席との間を空ける。 */
const MAX_SEAT_RADIUS_PITCH_RATIO = 0.36;
/** 人が座った席を塗る面の、車の幅の方向の長さと、隣の席の面との間。 */
const TAKEN_SEAT_FACE = { width: 72, gap: 4 } as const;

const frontAngles = {
  top: 0,
  right: 90,
  bottom: 180,
  left: 270,
} as const satisfies Record<ShuttleParkingSide, number>;

/** 待機枠に描いたときの、車の幅と長さ。 */
export function getBayCarSize(box: { width: number; height: number }): {
  width: number;
  length: number;
} {
  const scale = Math.min(box.width / BAY_LENGTH, box.height / CELL);
  return { width: CELL * scale, length: BAY_LENGTH * scale };
}

function getBodyLength({
  car,
  place,
}: Pick<ShuttleParkingCarBodyProps, "car" | "place">): number {
  switch (place.type) {
    case "lot":
      return car.capacity * CELL;
    case "driving":
      return place.lengthRatio * CELL;
    case "bay":
      return BAY_LENGTH;
  }
}

/** 上を向けて描いた車を、出ていく側へ向ける。 */
function getFrontTransform(front: ShuttleParkingSide, length: number): string {
  switch (front) {
    case "top":
      return "matrix(1 0 0 1 0 0)";
    case "right":
      return `matrix(0 1 -1 0 ${length} 0)`;
    case "bottom":
      return `matrix(-1 0 0 -1 ${CELL} ${length})`;
    case "left":
      return `matrix(0 -1 1 0 0 ${CELL})`;
  }
}

const frontCorners = {
  top: ["front", "front", "rear", "rear"],
  right: ["rear", "front", "front", "rear"],
  bottom: ["rear", "rear", "front", "front"],
  left: ["front", "rear", "rear", "front"],
} as const satisfies Record<
  ShuttleParkingSide,
  readonly [
    topLeft: "front" | "rear",
    topRight: "front" | "rear",
    bottomRight: "front" | "rear",
    bottomLeft: "front" | "rear",
  ]
>;

/** 車のマスを囲む縁の角を、前だけが丸い車体に合わせる。 */
export function getCarBorderRadius(
  front: ShuttleParkingSide,
  { columns, rows }: { columns: number; rows: number },
): string {
  const radii = frontCorners[front].map((end) =>
    end === "front" ? FRONT_RADIUS : REAR_RADIUS,
  );
  return [columns, rows]
    .map((cells) => radii.map((radius) => `${radius / cells}%`).join(" "))
    .join(" / ");
}

function getBodyPath(length: number): string {
  const near = BODY_INSET;
  const right = CELL - BODY_INSET;
  const rear = length - BODY_INSET;
  return [
    `M${near} ${near + FRONT_RADIUS}`,
    `A${FRONT_RADIUS} ${FRONT_RADIUS} 0 0 1 ${near + FRONT_RADIUS} ${near}`,
    `H${right - FRONT_RADIUS}`,
    `A${FRONT_RADIUS} ${FRONT_RADIUS} 0 0 1 ${right} ${near + FRONT_RADIUS}`,
    `V${rear - REAR_RADIUS}`,
    `A${REAR_RADIUS} ${REAR_RADIUS} 0 0 1 ${right - REAR_RADIUS} ${rear}`,
    `H${near + REAR_RADIUS}`,
    `A${REAR_RADIUS} ${REAR_RADIUS} 0 0 1 ${near} ${rear - REAR_RADIUS}Z`,
  ].join("");
}

export function ShuttleParkingCarBody({
  car,
  front,
  place,
  label,
}: ShuttleParkingCarBodyProps) {
  const paint = shuttleParkingColorPaints[car.color];
  const length = getBodyLength({ car, place });
  const seatedCount = place.type === "bay" ? place.seatedCount : 0;
  const horizontal = front === "left" || front === "right";
  const seatPitch = (length - CABIN_TOP - CABIN_BOTTOM_INSET) / car.capacity;
  const seatRadius = Math.min(
    maxSeatRadii[place.type],
    seatPitch * MAX_SEAT_RADIUS_PITCH_RATIO,
  );
  return (
    <svg
      viewBox={horizontal ? `0 0 ${length} ${CELL}` : `0 0 ${CELL} ${length}`}
      role={label === undefined ? undefined : "img"}
      aria-label={label}
      aria-hidden={label === undefined ? true : undefined}
      className="block size-full overflow-visible"
    >
      <g transform={getFrontTransform(front, length)}>
{V === "now" ? (<>        <path d={getBodyPath(length)} className="fill-play-touch" />
        <path
          d="M20 43L24.5 24.5Q50 17 75.5 24.5L80 43Q50 35.6 20 43Z"
          fill={paint.color}
        />
        {Array.from({ length: car.capacity }, (_, seat) => {
          const taken = seat < seatedCount;
          return (
            <g
              // biome-ignore lint/suspicious/noArrayIndexKey: 座席は位置で決まる
              key={seat}
              data-seat={taken ? "taken" : "empty"}
              transform={`translate(${CELL / 2} ${CABIN_TOP + seatPitch * (seat + 0.5)})`}
            >
              {taken ? (
                <rect
                  x={-TAKEN_SEAT_FACE.width / 2}
                  y={-(seatPitch - TAKEN_SEAT_FACE.gap) / 2}
                  width={TAKEN_SEAT_FACE.width}
                  height={seatPitch - TAKEN_SEAT_FACE.gap}
                  fill={paint.color}
                />
              ) : null}
              {/* 乗る人が着く所を測れるよう、形によらず同じ大きさの場所を取る。 */}
              <circle r={seatRadius} fill="none" />
              <path
                data-seat-glyph=""
                d={playGlyphPaths[paint.glyph]}
                transform={`rotate(${-frontAngles[front]}) scale(${seatRadius * SEAT_GLYPH_SCALE})`}
                {...(taken
                  ? { className: "fill-play-touch" }
                  : { fill: paint.color })}
              />
            </g>
          );
        })}
</>) : (
          <TrialCar
            color={paint.color}
            glyph={paint.glyph}
            angle={-frontAngles[front]}
            length={length}
            capacity={car.capacity}
            seatedCount={seatedCount}
            bay={place.type === "bay"}
          />
        )}
      </g>
    </svg>
  );
}

function TrialCar({
  color,
  glyph,
  angle,
  length,
  capacity,
  seatedCount,
  bay,
}: {
  color: string;
  glyph: keyof typeof playGlyphPaths;
  angle: number;
  length: number;
  capacity: number;
  seatedCount: number;
  bay: boolean;
}) {
  const tint = `color-mix(in oklab, ${color} 26%, #fffefb)`;
  const single = V === "3";
  const top = single ? 74 : 45;
  const pitch = (length - top - 15) / capacity;
  const r = Math.min(V === "2" ? 20 : 19, pitch * 0.36);
  const glass = V === "4" ? "#fffefb" : "color-mix(in oklab, var(--play-ground-color) 82%, var(--play-line-color))";
  const roof = V === "6" || V === "7";
  if (roof) {
    const seatTop = 46;
    const seatPitch = (length - seatTop - 12) / capacity;
    return (
      <>
        <path d={getBodyPath(length)} className="fill-play-touch" />
        <path d="M21 44L25.5 25Q50 18 74.5 25L79 44Q50 36.5 21 44Z" fill={glass} />
        {bay ? null : (
          <path d={`M26 ${length - 24}Q50 ${length - 20.5} 74 ${length - 24}L71 ${length - 15}Q50 ${length - 12.5} 29 ${length - 15}Z`} fill={glass} />
        )}
        {bay ? null : (
          <path d={playGlyphPaths[glyph]} transform={`translate(50 ${(44 + length - 24) / 2}) rotate(${angle}) scale(27)`} fill={color} />
        )}
        {Array.from({ length: capacity }, (_, seat) => {
          const taken = seat < seatedCount;
          const size = Math.min(18, seatPitch * 0.37);
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: 試作
            <g key={seat} data-seat={taken ? "taken" : "empty"} transform={`translate(50 ${seatTop + seatPitch * (seat + 0.5)})`}>
              <circle r={size} fill="none" />
              {bay ? (
                <path
                  data-seat-glyph=""
                  d={playGlyphPaths[glyph]}
                  transform={`rotate(${angle}) scale(${size * (taken ? 1.2 : 0.98)})`}
                  fill={taken ? color : "none"}
                  stroke={color}
                  strokeWidth={taken ? 0 : 4.5 / size}
                />
              ) : null}
            </g>
          );
        })}
      </>
    );
  }
  return (
    <>
      <path d={getBodyPath(length)} style={{ fill: V === "4" ? tint : "var(--play-touch)" }} />
      {single ? (
        <path d={playGlyphPaths[glyph]} transform={`translate(50 45) rotate(${angle}) scale(${27})`} fill={color} />
      ) : (
        <path d="M22 41L26 25Q50 18.5 74 25L78 41Q50 34.5 22 41Z" fill={glass} />
      )}
      {Array.from({ length: capacity }, (_, seat) => {
        const taken = seat < seatedCount;
        const y = top + pitch * (seat + 0.5);
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: 試作
          <g key={seat} data-seat={taken ? "taken" : "empty"} transform={`translate(50 ${y})`}>
            <circle r={r} fill="none" />
            {single ? (
              <circle
                data-seat-glyph=""
                r={Math.min(taken ? 15 : 12.5, pitch * 0.36)}
                fill={taken ? color : "none"}
                stroke={color}
                strokeWidth={taken ? 0 : 5}
              />
            ) : V === "2" ? (
              <path
                data-seat-glyph=""
                d={playGlyphPaths[glyph]}
                transform={`rotate(${angle}) scale(${r * (taken ? 1.22 : 1.02)})`}
                fill={taken ? color : "none"}
                stroke={color}
                strokeLinejoin="miter"
                strokeWidth={taken ? 0 : 5 / (r * 1.02)}
              />
            ) : (
              <>
                {taken ? <rect x={-36} y={-(pitch - 4) / 2} width={72} height={pitch - 4} fill={color} /> : null}
                <path
                  data-seat-glyph=""
                  d={playGlyphPaths[glyph]}
                  transform={`rotate(${angle}) scale(${r * 1.05})`}
                  fill={taken ? "#fffefb" : color}
                />
              </>
            )}
          </g>
        );
      })}
      {bay ? null : null}
    </>
  );
}
