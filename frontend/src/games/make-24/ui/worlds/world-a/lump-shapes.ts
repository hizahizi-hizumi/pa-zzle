import { placeCenters } from "@/games/make-24/ui/worlds/world-a/foundry-layout";
import type { Drop } from "@/games/make-24/ui/worlds/world-a/heat-field";

export const LUMP_REACH = 8;

/** 置き場所ごとの、ひとつの塊のいびつさ。 */
const singles = [
  { dx: -0.2, dy: 0.2, a: 22.7, b: 16.5 },
  { dx: 0.4, dy: -0.1, a: 22.3, b: 16.8 },
  { dx: 0, dy: 0, a: 22.4, b: 16.7 },
  { dx: 0.2, dy: 0.3, a: 22.7, b: 16.4 },
] as const;

/** 使った数の分だけ、こぶが並ぶ。数が増えるほど全体も大きくなる。 */
const lobes: Record<number, readonly Omit<Drop, "y">[]> = {
  2: [
    { x: -9.8, a: 14.2, b: 18.4 },
    { x: 9.9, a: 14.1, b: 17.9 },
  ],
  3: [
    { x: -13.8, a: 10.2, b: 18 },
    { x: 0, a: 10.4, b: 19 },
    { x: 13.8, a: 10.2, b: 18.2 },
  ],
  4: [
    { x: -15.9, a: 8.4, b: 18 },
    { x: -5.4, a: 8.6, b: 19.2 },
    { x: 5.4, a: 8.6, b: 19 },
    { x: 15.9, a: 8.4, b: 18.2 },
  ],
};

export function getLumpDrops(place: number, count: number): Drop[] {
  const { x, y } = placeCenters[place]!;
  const shape = lobes[count];
  if (!shape) {
    const { dx, dy, a, b } = singles[place]!;
    return [{ x: x + dx, y: y + dy, a, b }];
  }
  return shape.map((lobe, index) => ({
    x: x + lobe.x,
    y: y + (index % 2 === 0 ? 0.3 : -0.3),
    a: lobe.a,
    b: lobe.b,
  }));
}
