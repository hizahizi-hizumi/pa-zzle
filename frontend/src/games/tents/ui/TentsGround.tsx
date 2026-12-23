import { type CSSProperties, useCallback, useState } from "react";

import { campColorStyle, campColors } from "@/games/tents/ui/camp-colors";
import { RemainingDaylight } from "@/games/tents/ui/TentsGround/RemainingDaylight";
import { prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

type TentsGroundProps = {
  /** クリアして、日が暮れた。 */
  dusk: boolean;
  /** 暮れていく途中を飛ばした。 */
  duskSkipped: boolean;
};

/** 盤面の外の野原。盤面で草の絵を使うので、地には何も描かない。 */
export function TentsGround({ dusk, duskSkipped }: TentsGroundProps) {
  const [sunset, setSunset] = useState(false);
  if (!dusk && sunset) {
    setSunset(false);
  }
  const handleSunset = useCallback(() => setSunset(true), []);
  const daylightRemains =
    dusk && !sunset && !duskSkipped && !prefersReducedMotion();
  const style = {
    ...campColorStyle,
    // ブラウザの下端の色は、暮れの縁が降りきるまで昼のままにする。
    ...(daylightRemains && { "--browser-bottom-paint": campColors.meadow }),
  } as CSSProperties;

  return (
    <div
      className={cn(
        "size-full",
        dusk ? "bg-(--camp-twilight)" : "bg-(--camp-meadow)",
      )}
      style={style}
    >
      {daylightRemains && <RemainingDaylight onSunset={handleSunset} />}
    </div>
  );
}
