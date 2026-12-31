import {
  exactMarkDelayClassNames,
  violationMarkDelayClassNames,
} from "@/games/violation-mark-timing";

const timing = violationMarkDelayClassNames.group;

// 置いた瞬間に作られるカメラでも待つよう、作られた時点の姿を `starting` で決める。
export const cameraStateTimingClassName = `transition-[fill] group-data-violated:fill-play-touch starting:group-data-violated:fill-play-own ${timing}`;

export const cameraLensStateTimingClassName = `transition-[fill] group-data-violated:fill-play-wrong starting:group-data-violated:fill-(--blueprint-covered-floor) ${timing}`;

export const violatedFaceTimingClassName = `opacity-0 transition-opacity group-data-violated:opacity-100 starting:group-data-violated:opacity-0 ${timing}`;

export const clueStateTimingClassName = `transition-[color] group-data-exact:text-(--blueprint-exact-clue) ${exactMarkDelayClassNames.group} ${timing}`;
