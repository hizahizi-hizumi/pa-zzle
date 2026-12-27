/** 列の幅に対する、列の高さの上限。 */
export const QUEUE_HEIGHT_RATIO = 100 / 345;
/** 列の幅を1とした、1人の幅と列の高さの上限。 */
const sceneLimits = {
  fill: { personWidth: 22 / 345, height: QUEUE_HEIGHT_RATIO },
  /** 駐車場に高さを譲れるよう、1行に収める。 */
  tutorial: { personWidth: 22 / 345, height: 0.11 },
  /** 遊び方の小さな図では、人の色が見分けられるよう大きくする。 */
  figure: { personWidth: 36 / 345, height: QUEUE_HEIGHT_RATIO },
} as const;

export type QueueScene = keyof typeof sceneLimits;

const PERSON_WIDTH_STEP = 0.1 / 345;
/** 1人の幅を1とした、まとまりの間・行の詰めた高さ・行のゆったりした高さ。 */
const GROUP_GAP = 0.42;
const MIN_ROW_PITCH = 1.72;
const MAX_ROW_PITCH = 1.85;

export type QueueLayout<Group> = {
  /** 長さはどれも、列の幅を1とする。 */
  personWidth: number;
  groupGap: number;
  rowPitch: number;
  rows: Group[][];
};

function fillRows<Group extends { length: number }>(
  groups: readonly Group[],
  personWidth: number,
): Group[][] {
  const rows: Group[][] = [];
  let used = Number.POSITIVE_INFINITY;
  for (const group of groups) {
    const width = group.length * personWidth;
    if (used + width > 1) {
      rows.push([]);
      used = 0;
    }
    rows.at(-1)?.push(group);
    used += width + GROUP_GAP * personWidth;
  }
  return rows;
}

/** 列の高さの上限に収まる、いちばん大きい人で並べる。 */
export function layOutQueue<Group extends { length: number }>(
  groups: readonly Group[],
  scene: QueueScene,
): QueueLayout<Group> {
  const limits = sceneLimits[scene];
  let personWidth: number = limits.personWidth;
  let rows = fillRows(groups, personWidth);
  while (rows.length * personWidth * MIN_ROW_PITCH > limits.height) {
    personWidth -= PERSON_WIDTH_STEP;
    rows = fillRows(groups, personWidth);
  }
  return {
    personWidth,
    groupGap: GROUP_GAP * personWidth,
    rowPitch: Math.min(
      limits.height / Math.max(1, rows.length),
      MAX_ROW_PITCH * personWidth,
    ),
    rows,
  };
}
