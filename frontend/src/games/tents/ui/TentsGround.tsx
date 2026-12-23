import { useState } from "react";

import { EVENING_OFFSET } from "@/games/tents/ui/board/clear/clear-timing";
import { campColors } from "@/games/tents/ui/camp-colors";
import { DUSK_STEP_COUNT, useDuskStep } from "@/games/tents/ui/use-dusk-step";

type TentsGroundProps = {
  /** クリアして、日が暮れた。 */
  dusk: boolean;
  /** 暮れていく途中を飛ばした。 */
  duskSkipped: boolean;
};

function mixColors(from: string, to: string, ratio: number): string {
  const channels = [1, 3, 5].map((start) => {
    const [fromValue = 0, toValue = 0] = [from, to].map((color) =>
      Number.parseInt(color.slice(start, start + 2), 16),
    );
    return Math.round(fromValue + (toValue - fromValue) * ratio);
  });
  return `rgb(${channels.join(", ")})`;
}

/** 昼の野原が、夕焼けを通って宵の色になるまでの途中の色。`ratio` は 0 から 1。 */
function getDuskGroundColor(ratio: number): string {
  return ratio < EVENING_OFFSET
    ? mixColors(campColors.meadow, campColors.evening, ratio / EVENING_OFFSET)
    : mixColors(
        campColors.evening,
        campColors.twilight,
        (ratio - EVENING_OFFSET) / (1 - EVENING_OFFSET),
      );
}

/** 盤面の外の野原。盤面で草の絵を使うので、地には何も描かない。 */
export function TentsGround({ dusk, duskSkipped }: TentsGroundProps) {
  // 解き終えた盤面を開き直したときは、初めから暮れている。
  const [openedAtNight, setOpenedAtNight] = useState(dusk);
  if (!dusk && openedAtNight) {
    setOpenedAtNight(false);
  }
  const settled = dusk && (duskSkipped || openedAtNight);
  const duskStep = useDuskStep(dusk && !settled);
  const step = settled ? DUSK_STEP_COUNT : duskStep;

  return (
    <div
      // 見出しの帯とブラウザの色は、要素が入れ替わったときに地の色を読み直す（`useBrowserSurface`）。
      // 段ごとに入れ替えて、地と一緒に暮れさせる。
      key={step}
      className="size-full"
      style={{ backgroundColor: getDuskGroundColor(step / DUSK_STEP_COUNT) }}
    />
  );
}
