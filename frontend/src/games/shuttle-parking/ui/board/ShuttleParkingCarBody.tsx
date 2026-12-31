import { playGlyphPaths } from "@/components/play-glyphs";
import { SHUTTLE_PARKING_BOARD_DELAY_MS } from "@/games/shuttle-parking/play/exit-timeline";
import type {
  ShuttleParkingCar,
  ShuttleParkingSide,
} from "@/games/shuttle-parking/puzzle/lot";
import {
  CAR_CELL_LENGTH,
  getCarFrontTransform,
  getUpwardCarBodyPath,
} from "@/games/shuttle-parking/ui/board/car-body-shape";
import { SEAT_GLYPH_SCALE } from "@/games/shuttle-parking/ui/board/person-dimensions";
import { shuttleParkingColorPaints } from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";
import { cn } from "@/lib/utils";
import "@/games/shuttle-parking/ui/board/shuttle-parking-board.css";

type ShuttleParkingCarBodyProps = {
  car: Pick<ShuttleParkingCar, "capacity" | "color">;
  /** 出ていく側の辺。 */
  front: ShuttleParkingSide;
  /** 駐車場では定員のマス数の長さに、待機枠では枠に収まる決まった長さに描く。 */
  place: { type: "lot" } | { type: "bay"; seatedCount: number };
  /** 押せる物の中に描くときは、押せる物が名前を持つので渡さない。 */
  label?: string;
  /** 待機枠に入れたばかりの車を、縁取って示す。 */
  arrived?: boolean;
};

/** 待機枠では定員によらず同じ大きさにし、座席の数だけを変える。 */
const BAY_LENGTH = 194;
const CABIN_TOP = 43;
const CABIN_BOTTOM_INSET = 16.5;
const MAX_SEAT_RADIUS = 18;
/** 席の数を数えられるよう、隣の席との間を空ける。 */
const MAX_SEAT_RADIUS_PITCH_RATIO = 0.34;
/** 人が座った席を塗る面の、車の幅の方向の長さと、隣の席の面との間。 */
const TAKEN_SEAT_FACE = { width: 72, gap: 4 } as const;

const frontAngles = {
  top: 0,
  right: 90,
  bottom: 180,
  left: 270,
} as const satisfies Record<ShuttleParkingSide, number>;

function getBodyLength({
  car,
  place,
}: Pick<ShuttleParkingCarBodyProps, "car" | "place">): number {
  switch (place.type) {
    case "lot":
      return car.capacity * CAR_CELL_LENGTH;
    case "bay":
      return BAY_LENGTH;
  }
}

export function ShuttleParkingCarBody({
  car,
  front,
  place,
  label,
  arrived = false,
}: ShuttleParkingCarBodyProps) {
  const paint = shuttleParkingColorPaints[car.color];
  const length = getBodyLength({ car, place });
  const seatedCount = place.type === "bay" ? place.seatedCount : 0;
  const horizontal = front === "left" || front === "right";
  const seatPitch = (length - CABIN_TOP - CABIN_BOTTOM_INSET) / car.capacity;
  const seatRadius = Math.min(
    MAX_SEAT_RADIUS,
    seatPitch * MAX_SEAT_RADIUS_PITCH_RATIO,
  );
  return (
    <svg
      viewBox={
        horizontal
          ? `0 0 ${length} ${CAR_CELL_LENGTH}`
          : `0 0 ${CAR_CELL_LENGTH} ${length}`
      }
      role={label === undefined ? undefined : "img"}
      aria-label={label}
      aria-hidden={label === undefined ? true : undefined}
      className="block size-full overflow-visible"
    >
      <g transform={getCarFrontTransform(front, length)}>
        <path
          d={getUpwardCarBodyPath(length)}
          className={cn(
            "fill-play-touch stroke-(length:--border-width-play-line) [vector-effect:non-scaling-stroke]",
            arrived && "shuttle-parking-arrived",
          )}
          style={
            arrived
              ? { animationDuration: `${SHUTTLE_PARKING_BOARD_DELAY_MS}ms` }
              : undefined
          }
        />
        {/* 濃い色で塗ると席の組の色に混ざって目に入るので、窓は背景に近い淡い色にする。 */}
        <path
          d="M22 41L26 25Q50 18.5 74 25L78 41Q50 34.5 22 41Z"
          className="fill-play-recess"
        />
        {Array.from({ length: car.capacity }, (_, seat) => {
          const taken = seat < seatedCount;
          return (
            <g
              // biome-ignore lint/suspicious/noArrayIndexKey: 座席は位置で決まる
              key={seat}
              data-seat={taken ? "taken" : "empty"}
              transform={`translate(${CAR_CELL_LENGTH / 2} ${CABIN_TOP + seatPitch * (seat + 0.5)})`}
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
              <path
                d={playGlyphPaths[paint.glyph]}
                transform={`rotate(${-frontAngles[front]}) scale(${seatRadius * SEAT_GLYPH_SCALE})`}
                {...(taken
                  ? { className: "fill-play-touch" }
                  : { fill: paint.color })}
              />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
