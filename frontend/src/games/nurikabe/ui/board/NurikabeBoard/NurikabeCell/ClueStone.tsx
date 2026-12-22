import { cn } from "@/lib/utils";

type ClueStoneProps = {
  clue: number;
  violating: boolean;
  onMoss: boolean;
};

/** 数字を彫った石。苔の上では、まわりの苔が見えるよう小さくする。 */
export function ClueStone({ clue, violating, onMoss }: ClueStoneProps) {
  return (
    <span
      className={cn(
        "relative flex size-full items-center justify-center",
        onMoss && "scale-[0.82]",
      )}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full">
        <path
          d="M50 14C74 12 88 30 86 52C85 76 68 87 48 86C26 86 13 72 15 49C16 28 28 15 50 14Z"
          className={
            violating ? "fill-(--nurikabe-shu)" : "fill-(--nurikabe-stone)"
          }
        />
        <path
          d="M50 14C74 12 88 30 86 52C70 40 40 38 16 46C18 27 30 15 50 14Z"
          className={
            violating
              ? "fill-(--nurikabe-shu-top)"
              : "fill-(--nurikabe-stone-top)"
          }
        />
      </svg>
      <span
        className={cn(
          "relative font-bold text-(--nurikabe-clue) tabular-nums leading-none",
          clue > 9 && "text-[0.82em]",
        )}
      >
        {clue}
      </span>
    </span>
  );
}
