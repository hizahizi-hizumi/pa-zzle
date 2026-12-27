/** 盤面の左上の角を原点に、マスの一辺を 1 とした座標。 */
export type RoutePoint = { x: number; y: number };

/** 隣り合うマスの中心を、角が直角の1本の線でつなぐ。 */
export function getRouteLinePath(centers: readonly RoutePoint[]): string {
  return `M${centers.map(({ x, y }) => `${x} ${y}`).join("L")}`;
}
