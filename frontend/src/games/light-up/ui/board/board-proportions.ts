type LightUpBoardProportions = {
  /** 1マスを 100 とした値。 */
  wallLineWidth: number;
  /** 1マスを 100 とした値。 */
  markLineWidth: number;
  cameraRatio: number;
  clueRatio: number;
};

/** 線の太さを決めるときに基準にする、盤面の幅。 */
const REFERENCE_BOARD_WIDTH_PX = 345;
const LARGEST_ROOMY_SIZE = 6;

function toCellUnits(widthPx: number, size: number): number {
  return (widthPx * size * 100) / REFERENCE_BOARD_WIDTH_PX;
}

/** マスの細かい盤面では、壁の線を細くし、カメラと数字をマスの中で大きめにする。 */
export function getLightUpBoardProportions(
  size: number,
): LightUpBoardProportions {
  if (size <= LARGEST_ROOMY_SIZE) {
    // これより小さい例の盤面でも、マスに対する太さを 6×6 と同じにする。
    return {
      wallLineWidth: toCellUnits(4, LARGEST_ROOMY_SIZE),
      markLineWidth: toCellUnits(2.4, LARGEST_ROOMY_SIZE),
      cameraRatio: 0.7,
      clueRatio: 0.58,
    };
  }
  return {
    wallLineWidth: toCellUnits(3, size),
    markLineWidth: toCellUnits(2.4, size),
    cameraRatio: 0.76,
    clueRatio: 0.62,
  };
}
