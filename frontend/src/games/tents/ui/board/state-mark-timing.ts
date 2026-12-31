import {
  exactMarkDelayClassNames,
  violationMarkDelayClassNames,
} from "@/games/violation-mark-timing";

// まだ操作の無い盤面（`data-marks-settled`）では、済んだ姿として待たずに出す。
const settledClassName = "in-data-marks-settled:delay-0!";

// 張った瞬間に作られるテントでも待つよう、作られた時点の姿を `starting` で決める。
export const violationMarkTimingClassName = `opacity-0 transition-opacity group-data-violated:opacity-100 starting:group-data-violated:opacity-0 ${violationMarkDelayClassNames.group} ${settledClassName}`;

export const lineStateTimingClassName = `transition-colors data-violated:text-play-touch data-exact:text-play-done ${violationMarkDelayClassNames.self} ${exactMarkDelayClassNames.self} ${settledClassName}`;
