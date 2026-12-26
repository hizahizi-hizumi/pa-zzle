import { PERSON_SIZE } from "@/games/shuttle-parking/ui/board/person-dimensions";

/** 1人分の場所の高さを1とした、人の高さと、場所の幅。頭と体の間より、前後の人との間をはっきり広くする。 */
export const CROWD_PERSON_HEIGHT = 0.8;
const CROWD_CELL_WIDTH = 0.68;
/** 少ない人数でも、1人が駐車場の高さのこの割合より大きくならないようにする。 */
const MIN_SIDE = 4.2;
/** 端の人が跳ねても駐車場から出ない余白。 */
const CROWD_MARGIN = 0.3;

export type CrowdPlace = {
  /** 1人分の場所の、中央と足元。 */
  x: number;
  feetY: number;
  /** 左下の角から現れる順番。 */
  step: number;
};

export type CrowdLayout = {
  /** 1人分の場所の高さを1とした、駐車場の一辺。 */
  side: number;
  stepCount: number;
  places: readonly CrowdPlace[];
};

/** 送り出した人数を、駐車場の真ん中に、どの行もほぼ同じ人数で並べる。 */
export function layOutCrowd(count: number): CrowdLayout {
  const columnCount = Math.max(
    1,
    Math.ceil(Math.sqrt(count / CROWD_CELL_WIDTH)),
  );
  const rowCount = Math.ceil(count / columnCount);
  const side = Math.max(
    MIN_SIDE,
    Math.max(columnCount * CROWD_CELL_WIDTH, rowCount) + CROWD_MARGIN * 2,
  );
  const places = Array.from({ length: rowCount }, (_, row) => {
    const start = Math.round((count * row) / rowCount);
    const length = Math.round((count * (row + 1)) / rowCount) - start;
    return Array.from({ length }, (_, column) => ({
      x: side / 2 + (column - (length - 1) / 2) * CROWD_CELL_WIDTH,
      feetY: (side - rowCount) / 2 + row + (1 + CROWD_PERSON_HEIGHT) / 2,
      step: rowCount - 1 - row + column,
    }));
  }).flat();
  return {
    side,
    stepCount: Math.max(0, ...places.map(({ step }) => step + 1)),
    places,
  };
}

/** `CROWD_PERSON_HEIGHT` の高さで描くときの、人の寸法に掛ける倍率。 */
export const CROWD_PERSON_SCALE = CROWD_PERSON_HEIGHT / PERSON_SIZE.height;
