export type WarshipFittings = {
  /** 甲板の板の継ぎ目。 */
  deckSeams: readonly number[];
  /** 端の砲塔のほかの主砲。 */
  turrets: readonly {
    position: number;
    facing: "bow" | "stern";
    scale: number;
  }[];
  /** 艦橋と煙突の土台。 */
  deckhouse: { from: number; to: number; halfWidth: number };
  /** 土台の両わきに並ぶ副砲。 */
  secondaryGuns: readonly number[];
  bridge: { position: number; scale: number };
  funnels: readonly number[];
  /** 煙突より後ろに立つ、低い見張り台。 */
  aftTower?: number;
};

const DECKHOUSE_HALF_WIDTH = 0.15;
const INNER_TURRET_SCALE = 0.92;

/**
 * 船の長さごとの、甲板の上の物。位置は左端のマスの中心から、マス幅を 1 として測る。
 * 長い船ほど主砲・煙突・副砲を増やし、長さを数えなくても別の艦に見えるようにする。
 */
const fittingsByLength = [
  {
    deckSeams: [],
    turrets: [{ position: -0.045, facing: "bow", scale: 0.62 }],
    deckhouse: { from: 0.07, to: 0.29, halfWidth: 0.1 },
    secondaryGuns: [],
    bridge: { position: 0.145, scale: 0.6 },
    funnels: [],
  },
  {
    deckSeams: [],
    turrets: [],
    deckhouse: { from: 0.4, to: 0.62, halfWidth: DECKHOUSE_HALF_WIDTH },
    secondaryGuns: [],
    bridge: { position: 0.5, scale: 0.72 },
    funnels: [],
  },
  {
    deckSeams: [0.5, 1.5],
    turrets: [],
    deckhouse: { from: 0.55, to: 1.45, halfWidth: DECKHOUSE_HALF_WIDTH },
    secondaryGuns: [1.03, 1.33],
    bridge: { position: 0.72, scale: 1 },
    funnels: [1.18],
  },
  {
    deckSeams: [0.5, 2.5],
    turrets: [{ position: 0.72, facing: "bow", scale: INNER_TURRET_SCALE }],
    deckhouse: { from: 1, to: 2.36, halfWidth: DECKHOUSE_HALF_WIDTH },
    secondaryGuns: [1.5, 1.82, 2.24],
    bridge: { position: 1.18, scale: 1 },
    funnels: [1.66, 2.03],
  },
  {
    deckSeams: [0.5, 3.5],
    turrets: [
      { position: 0.72, facing: "bow", scale: INNER_TURRET_SCALE },
      { position: 3.32, facing: "stern", scale: INNER_TURRET_SCALE },
    ],
    deckhouse: { from: 1, to: 2.95, halfWidth: DECKHOUSE_HALF_WIDTH },
    secondaryGuns: [1.5, 1.95, 2.4, 2.82],
    bridge: { position: 1.18, scale: 1 },
    funnels: [1.72, 2.17],
    aftTower: 2.62,
  },
] as const satisfies readonly WarshipFittings[];

/** 決まりより長く置いた船には、いちばん長い艦の物を載せる。 */
export function getWarshipFittings(length: number): WarshipFittings {
  return fittingsByLength[length - 1] ?? fittingsByLength[4];
}
