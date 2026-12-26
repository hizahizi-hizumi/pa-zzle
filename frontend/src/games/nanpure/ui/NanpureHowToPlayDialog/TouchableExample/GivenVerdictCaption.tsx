import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { HowToPlayVerdictLine } from "@/components/HowToPlayVerdictLine";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { NanpureUnitKind } from "@/games/nanpure/puzzle/rules";
import { nanpureCellToneClassNames } from "@/games/nanpure/ui/board/nanpure-cell-tone";
import { describeNanpureConflictKinds } from "@/games/nanpure/ui/NanpureHowToPlayDialog/conflict-reason";
import { nanpureGroundDesign } from "@/games/nanpure/ui/nanpure-ground-design";

type GivenVerdictCaptionProps = {
  changeable: boolean;
  conflictKinds: readonly NanpureUnitKind[];
};

const changeLabels = { allowed: "変えられる", disallowed: "変えられない" };

const legendDigit = 5;

export function GivenVerdictCaption({
  changeable,
  conflictKinds,
}: GivenVerdictCaptionProps) {
  return (
    <span className="flex w-full flex-col items-center">
      <HowToPlayVerdict
        verdict={changeable ? "allowed" : "disallowed"}
        labels={changeLabels}
        reason={describeNanpureConflictKinds(conflictKinds, { also: false })}
      />
      {/* 判定の下に理由が出入りしても凡例を動かさないよう、1行分を空ける。 */}
      {/* 盤面のマスの読み上げ名が最初からある数字かを伝えるので、凡例は読み上げない。 */}
      <span
        aria-hidden="true"
        {...getPlaySceneAttributes(nanpureGroundDesign)}
        className="mt-[calc(1lh+--spacing(2))] flex gap-4 text-muted-foreground"
      >
        <HowToPlayVerdictLine
          mark={
            <span className={nanpureCellToneClassNames.clue}>
              {legendDigit}
            </span>
          }
        >
          最初からある数字
        </HowToPlayVerdictLine>
        <HowToPlayVerdictLine
          mark={
            <span className={nanpureCellToneClassNames.entered}>
              {legendDigit}
            </span>
          }
        >
          入れた数字
        </HowToPlayVerdictLine>
      </span>
    </span>
  );
}
