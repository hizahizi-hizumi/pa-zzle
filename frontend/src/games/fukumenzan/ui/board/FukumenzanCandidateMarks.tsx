import type { FukumenzanDigit } from "@/games/fukumenzan/puzzle/state";
import { fukumenzanToneClassNames } from "@/games/fukumenzan/ui/fukumenzan-tone";
import { cn } from "@/lib/utils";

type FukumenzanCandidateMarksProps = {
  /** 書いた候補。小さい順。 */
  candidates: readonly FukumenzanDigit[];
  /** ほかの文字に入っている数字。その候補は、もう使えないと分かるよう淡く打ち消して描く。 */
  usedDigits: readonly (FukumenzanDigit | null)[];
};

/** 1段に並べる候補の数の上限。これを超えたら2段に分ける。 */
const CANDIDATES_PER_ROW = 5;

/**
 * 文字のマスに鉛筆で書いた候補。書いた数字を小さい順に詰めて並べ、5つを超えたら2段に分ける。
 * 文字の位置と大きさは変えず、マスの内側に薄く敷いた地の上に書いて文字を淡く沈め、隣のマスの候補と続けて読めないよう、
 * マスごとの地のまとまりで区切る。字の大きさは候補の数によらずそろえる。
 */
export function FukumenzanCandidateMarks({
  candidates,
  usedDigits,
}: FukumenzanCandidateMarksProps) {
  const firstRowLength =
    candidates.length > CANDIDATES_PER_ROW
      ? Math.ceil(candidates.length / 2)
      : candidates.length;
  const rows = [
    candidates.slice(0, firstRowLength),
    candidates.slice(firstRowLength),
  ].filter((row) => row.length > 0);
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-[5%] flex flex-col items-center justify-center rounded-[16%]",
        fukumenzanToneClassNames.candidateFill,
      )}
    >
      {rows.map((row) => (
        <span key={row.join()} className="flex justify-center">
          {row.map((digit) => (
            <span
              key={digit}
              data-fukumenzan-candidate={digit}
              className={cn(
                "font-sans font-medium tabular-nums leading-[1.05] [font-size:30cqh]",
                fukumenzanToneClassNames.candidate,
                usedDigits.includes(digit) &&
                  "line-through opacity-45 [text-decoration-thickness:0.1em]",
              )}
            >
              {digit}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}
