type NumberPadView = {
  scrollLeft: number;
  viewWidth: number;
  /** 欄の中身の左端から測った、選んでいる数字の位置と幅。 */
  numberLeft: number;
  numberWidth: number;
  /** 数字を置く・外すなどで、並びが変わったか。 */
  numbersChanged: boolean;
};

/** 欄の丸い端で欠けずに見える、端からの幅。 */
const EDGE_INSET_PX = 8;

/**
 * 選んでいる数字を見せる位置まで送った `scrollLeft`。見えていれば動かさない。
 * - 並びが変わっていなければ、押した数字を指の下から動かさないよう、切れた分だけ送る。全部隠れていれば真ん中に送る。
 * - 並びが変わったら、隣の数字も見えていなければ真ん中に送る。
 */
export function getNumberPadScrollLeft({
  scrollLeft,
  viewWidth,
  numberLeft,
  numberWidth,
  numbersChanged,
}: NumberPadView): number {
  const numberRight = numberLeft + numberWidth;
  const inset = EDGE_INSET_PX + (numbersChanged ? numberWidth : 0);
  const farthestLeft = numberLeft - inset;
  const nearestLeft = numberRight + inset - viewWidth;
  if (scrollLeft <= farthestLeft && scrollLeft >= nearestLeft) {
    return scrollLeft;
  }
  const hidden =
    numberRight <= scrollLeft || numberLeft >= scrollLeft + viewWidth;
  if (numbersChanged || hidden) {
    return numberLeft - (viewWidth - numberWidth) / 2;
  }
  return scrollLeft > farthestLeft ? farthestLeft : nearestLeft;
}
