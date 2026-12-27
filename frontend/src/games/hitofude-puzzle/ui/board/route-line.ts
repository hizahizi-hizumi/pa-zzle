/** 盤面の左上の角を原点に、マスの一辺を 1 とした座標。 */
export type RoutePoint = { x: number; y: number };

/** 道が曲がるマスで、角の丸みの半径。道の太さの半分より大きくして、内側も丸く見せる。 */
const CORNER_RADIUS = 0.38;

/**
 * 道の `d` で、マスの一辺を何とするか。
 * 1 のように小さくすると、ブラウザが曲がり角の長さを粗く測り、道をたどる光が終点に届かずに終わる。
 */
export const ROUTE_PATH_UNIT = 100;

function formatPoint({ x, y }: RoutePoint): string {
  return [x, y]
    .map((length) => Math.round(length * ROUTE_PATH_UNIT * 100) / 100)
    .join(" ");
}

function getPointToward(from: RoutePoint, to: RoutePoint): RoutePoint {
  return {
    x: from.x + (to.x - from.x) * CORNER_RADIUS,
    y: from.y + (to.y - from.y) * CORNER_RADIUS,
  };
}

/** 隣り合うマスの中心を、角を丸めた1本の線でつなぐ。中心が1つだけのときは、丸い線端だけが出る長さ0の線にする。 */
export function getRouteLinePath(centers: readonly RoutePoint[]): string {
  const radius = CORNER_RADIUS * ROUTE_PATH_UNIT;
  return centers
    .map((point, index) => {
      const previous = centers[index - 1];
      const next = centers[index + 1];
      if (previous === undefined) {
        return `M${formatPoint(point)}${next === undefined ? "h0" : ""}`;
      }
      if (next === undefined) {
        return `L${formatPoint(point)}`;
      }
      const turn =
        (point.x - previous.x) * (next.y - point.y) -
        (point.y - previous.y) * (next.x - point.x);
      if (turn === 0) {
        return "";
      }
      const start = formatPoint(getPointToward(point, previous));
      const end = formatPoint(getPointToward(point, next));
      return `L${start}A${radius} ${radius} 0 0 ${turn > 0 ? 1 : 0} ${end}`;
    })
    .join("");
}
