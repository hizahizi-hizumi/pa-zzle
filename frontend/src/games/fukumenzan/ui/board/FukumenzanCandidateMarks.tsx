import type { FukumenzanDigit } from "@/games/fukumenzan/puzzle/state";
import { fukumenzanToneClassNames } from "@/games/fukumenzan/ui/fukumenzan-tone";
import { cn } from "@/lib/utils";

type FukumenzanCandidateMarksProps = {
  /** 書いた候補。小さい順。 */
  candidates: readonly FukumenzanDigit[];
  /**
   * ほかの文字に入っている数字。その候補は、もう使えないと分かるよう淡く描く。打ち消し線は 0 を θ に見せるので引かない。
   */
  usedDigits: readonly (FukumenzanDigit | null)[];
};

/** 1段に並べる候補の数の上限。これを超えたら2段に分ける。 */
const CANDIDATES_PER_ROW = 5;

/**
 * 文字のマスに鉛筆で書いた候補。文字の下に空けた帯に、書いた数字を小さい順に詰めて並べ、5つを超えたら2段に分ける。
 * 候補のあるマスにだけ淡い地を敷き、どの文字の候補かをマスごとのまとまりで示す。文字は地の上に通常の濃さのまま上寄りに
 * 書き、候補より強く読めるようにする。2段のときは字を少し小さくして帯に収める。
 */
export function FukumenzanCandidateMarks({
  candidates,
  usedDigits,
}: FukumenzanCandidateMarksProps) {
  const twoRows = candidates.length > CANDIDATES_PER_ROW;
  const firstRowLength = twoRows
    ? Math.ceil(candidates.length / 2)
    : candidates.length;
  const rows = [
    candidates.slice(0, firstRowLength),
    candidates.slice(firstRowLength),
  ].filter((row) => row.length > 0);
  return (
    <span aria-hidden="true" className="pointer-events-none">
      <span
        className={cn(
          "absolute inset-[4%] rounded-[16%]",
          fukumenzanToneClassNames.candidateFill,
        )}
      />
      <span className="absolute inset-x-[5%] bottom-[5%] flex h-[42%] flex-col items-center justify-center">
        {rows.map((row) => (
          <span key={row.join()} className="flex justify-center">
            {row.map((digit) => (
              <span
                key={digit}
                data-fukumenzan-candidate={digit}
                data-fukumenzan-used={usedDigits.includes(digit) || undefined}
                className={cn(
                  "font-sans font-medium tabular-nums leading-none",
                  twoRows ? "[font-size:24cqh]" : "[font-size:30cqh]",
                  fukumenzanToneClassNames.candidate,
                  usedDigits.includes(digit) && "opacity-30",
                )}
              >
                {digit}
              </span>
            ))}
          </span>
        ))}
      </span>
    </span>
  );
}
