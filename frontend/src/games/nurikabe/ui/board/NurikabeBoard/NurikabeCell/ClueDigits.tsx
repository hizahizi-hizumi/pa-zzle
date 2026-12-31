import { playFigureProportions } from "@/components/play-figure-proportions";
import { playPartStyles } from "@/components/play-part-styles";
import { clearChangeTransitionStyle } from "@/games/play-motion";
import { cn } from "@/lib/utils";

type ClueDigitsProps = {
  clue: number;
  violating: boolean;
  /** 解いている間は、囲み終えた庭の数字を薄くする。 */
  inClosedIsland: boolean;
  solved: boolean;
};

function getClueClassName(violating: boolean, done: boolean): string {
  if (violating) {
    return playPartStyles.onFilledFace;
  }
  return done ? playPartStyles.done : playPartStyles.given;
}

export function ClueDigits({
  clue,
  violating,
  inClosedIsland,
  solved,
}: ClueDigitsProps) {
  const done = inClosedIsland && !solved;
  return (
    <svg viewBox="0 0 100 100" className="size-full">
      {/* HTML の文字は行の高さを画素に丸めて置くので、小さいマスで数字がマスの中央からずれる。 */}
      <text
        x="50"
        y="50"
        dy="0.364em"
        textAnchor="middle"
        fontSize={clue > 9 ? 48 : playFigureProportions.clueFontSize * 100}
        className={cn(
          solved && "transition-[fill] motion-reduce:transition-none",
          getClueClassName(violating, done),
        )}
        style={solved ? clearChangeTransitionStyle : undefined}
      >
        {clue}
      </text>
    </svg>
  );
}
