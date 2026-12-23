import { HowToPlayVerdictLine } from "@/components/HowToPlayVerdictLine";
import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import { kotobaAteFlapMarkAppearances } from "@/games/kotoba-ate/ui/mark-appearance";
import { kotobaAteMarkNames } from "@/games/kotoba-ate/ui/mark-names";
import { cn } from "@/lib/utils";

const marks = [
  "exact",
  "elsewhere",
  "absent",
] as const satisfies readonly KotobaAteMark[];

export function MarkLegend() {
  return (
    <span className="flex flex-col gap-1">
      {marks.map((mark) => {
        const { surface, disc } = kotobaAteFlapMarkAppearances[mark];
        return (
          <HowToPlayVerdictLine
            key={mark}
            mark={
              <span
                className={cn(
                  "flex size-full items-center justify-center rounded-[3px]",
                  surface,
                )}
              >
                {disc === null ? null : (
                  <span className={cn("size-[75%] rounded-full", disc)} />
                )}
              </span>
            }
          >
            {kotobaAteMarkNames[mark]}
          </HowToPlayVerdictLine>
        );
      })}
    </span>
  );
}
