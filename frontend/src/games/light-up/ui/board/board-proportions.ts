type LightUpBoardProportions = {
  cameraRatio: number;
  clueRatio: number;
};

const LARGEST_ROOMY_SIZE = 6;

/** マスの細かい盤面では、カメラと数字をマスの中で大きめにする。 */
export function getLightUpBoardProportions(
  size: number,
): LightUpBoardProportions {
  if (size <= LARGEST_ROOMY_SIZE) {
    return {
      cameraRatio: 0.7,
      clueRatio: 0.58,
    };
  }
  return {
    cameraRatio: 0.76,
    clueRatio: 0.62,
  };
}
