import { cn } from "@/lib/utils";

type ClueStoneProps = {
  clue: number;
  violating: boolean;
  onMoss: boolean;
};

const colorClassNames = {
  open: { stone: "fill-(--nurikabe-stone)", clue: "fill-(--nurikabe-clue)" },
  onMoss: {
    stone: "fill-(--nurikabe-stone-on-moss)",
    clue: "fill-(--nurikabe-clue-on-moss)",
  },
  violating: { stone: "fill-play-wrong", clue: "fill-play-touch" },
} as const;

export function ClueStone({ clue, violating, onMoss }: ClueStoneProps) {
  const classNames =
    colorClassNames[violating ? "violating" : onMoss ? "onMoss" : "open"];
  return (
    <span
      className={cn(
        "relative flex size-full items-center justify-center",
        // まわりの苔が見えるよう小さくする。
        onMoss && "scale-[0.84]",
      )}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full">
        <path
          d="M50 14C74 12 88 30 86 52C85 76 68 87 48 86C26 86 13 72 15 49C16 28 28 15 50 14Z"
          className={classNames.stone}
        />
        {/* HTML の文字は行の高さを画素に丸めて置くので、小さいマスで数字が石の中央からずれる。 */}
        <text
          x="50"
          y="50"
          dy="0.364em"
          textAnchor="middle"
          fontSize={clue > 9 ? 42 : 50}
          className={cn("font-sans font-bold", classNames.clue)}
        >
          {clue}
        </text>
      </svg>
    </span>
  );
}
