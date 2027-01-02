import type { ShuttleParkingSide } from "@/games/shuttle-parking/puzzle/lot";

/** 車の幅を占める1マスの長さ。 */
export const CAR_CELL_LENGTH = 100;
const BODY_INSET = 6;
const FRONT_RADIUS = 30;
const REAR_RADIUS = 5;

/** 上を向けて描いた車を、出ていく側へ向ける。 */
export function getCarFrontTransform(
  front: ShuttleParkingSide,
  length: number,
): string {
  switch (front) {
    case "top":
      return "matrix(1 0 0 1 0 0)";
    case "right":
      return `matrix(0 1 -1 0 ${length} 0)`;
    case "bottom":
      return `matrix(-1 0 0 -1 ${CAR_CELL_LENGTH} ${length})`;
    case "left":
      return `matrix(0 -1 1 0 0 ${CAR_CELL_LENGTH})`;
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

export function getUpwardCarBodyPath(length: number): string {
  const near = BODY_INSET;
  const right = CAR_CELL_LENGTH - BODY_INSET;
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
