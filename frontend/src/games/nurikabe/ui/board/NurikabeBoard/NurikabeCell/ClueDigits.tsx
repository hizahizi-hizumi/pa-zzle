import { playFigureProportions } from "@/components/play-figure-proportions";
import { playPartStyles } from "@/components/play-part-styles";

type ClueDigitsProps = {
  clue: number;
  violating: boolean;
  /** 囲み終えた庭の数字か。完成した盤面では、どの数字も読めるように薄くしない。 */
  done: boolean;
};

function getClueClassName(violating: boolean, done: boolean): string {
  if (violating) {
    return playPartStyles.onFilledFace;
  }
  return done ? playPartStyles.done : playPartStyles.given;
}

export function ClueDigits({ clue, violating, done }: ClueDigitsProps) {
  return (
    <svg viewBox="0 0 100 100" className="size-full">
      {/* HTML の文字は行の高さを画素に丸めて置くので、小さいマスで数字がマスの中央からずれる。 */}
      <text
        x="50"
        y="50"
        dy="0.364em"
        textAnchor="middle"
        fontSize={clue > 9 ? 48 : playFigureProportions.clueFontSize * 100}
        className={getClueClassName(violating, done)}
      >
        {clue}
      </text>
    </svg>
  );
}
