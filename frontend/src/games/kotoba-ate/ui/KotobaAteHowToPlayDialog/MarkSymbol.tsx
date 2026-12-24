import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import { kotobaAteFlapMarkAppearances } from "@/games/kotoba-ate/ui/mark-appearance";
import { cn } from "@/lib/utils";

type MarkSymbolProps = { mark: KotobaAteMark };

export function MarkSymbol({ mark }: MarkSymbolProps) {
  const { surface, disc } = kotobaAteFlapMarkAppearances[mark];
  return (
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
  );
}
