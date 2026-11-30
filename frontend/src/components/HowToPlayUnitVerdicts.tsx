import type { CSSProperties } from "react";

import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayMarkLegend } from "@/components/HowToPlayMarkLegend";
import type { HowToPlayVerdictLabels } from "@/components/HowToPlayVerdict";
import { HowToPlayVerdictMark } from "@/components/HowToPlayVerdictMark";
import { cn } from "@/lib/utils";

/**
 * 1つの単位（試験管・列など）の真下に付ける答え。
 * - `allowed` / `disallowed`: 選んでいる間の、選んでいる物からその単位へ手を打てるか。`reason` は打てないわけ（`reasons` の1つ）。
 * - `done`: 打った後の、試した手で打った先の単位。今の盤面の答えではなく、試した手の結果。
 */
export type HowToPlayUnitAnswer =
  | { result: "allowed" }
  | { result: "disallowed"; reason: string | null }
  | { result: "done" };

/** 答えの言葉。手の動詞で言う。`done` は打った後の言葉（注げた・置けた など）で、単位の幅に収まる長さにする。 */
export type HowToPlayUnitVerdictLabels = HowToPlayVerdictLabels & {
  done: string;
};

type HowToPlayUnitVerdictsProps = {
  /** 単位ごとの答え。答えを付けない単位（選んでいる物自身など）は `null`。 */
  answers: readonly (HowToPlayUnitAnswer | null)[];
  labels: HowToPlayUnitVerdictLabels;
  /** ✕ のわけとして出しうる言葉のすべて。単位の幅に収まる短い言葉にする。 */
  reasons: readonly string[];
  /** 読み上げで単位を呼ぶ名前（「試験管 1」「列1」など）。`position` は左から1始まり。 */
  getUnitName: (position: number) => string;
  /** 並びの幅（CSS の長さ）と単位の間（CSS の長さ）。例の盤面の単位の並びにそろえる。 */
  width: string;
  columnGap: string;
  /**
   * 3つの段の強さ。
   * - `even`: 記号・わけ・凡例を同じ強さで並べる。
   * - `marks`: 記号を主にし、わけと凡例を一段小さく淡く添える。単位が狭くわけが隣のわけと近づく盤面や、記号の段と盤面の間が
   *   空く盤面で、どの単位の答えかを記号で先に読ませる。
   */
  emphasis?: "even" | "marks";
};

/**
 * 1つの盤面で手ごとに付ける答え。各単位の真下に ✓ / ✕ を並べ、その下の言葉の段に、✕ には押す前から打てないわけを、
 * 打った単位の ✓ には打った後の言葉を添え、さらにその下に1行で印の凡例（✓ 注げる　✕ 注げない など）を添える。
 * 見ただけでは打てそうに見える単位（満杯なのに上の色が同じ など）があるため、わけは押す前から添える。
 * 答えの意味は単位の幅に収まらないので、単位ごとに書かず凡例の行にまとめる。凡例は付けた答えの記号だけを説明し、
 * 盤面の真ん中に置く。打った後は凡例の行を消す。
 * 単位ごとの言葉は、出しうる言葉をすべて層として重ね、今の答えの言葉だけを見せる。言葉の段と凡例の行の高さは最初から取り、
 * 答えが1つも無いときも同じ高さの場所を取って、周りを動かさない。
 */
export function HowToPlayUnitVerdicts({
  answers,
  labels,
  reasons,
  getUnitName,
  width,
  columnGap,
  emphasis = "even",
}: HowToPlayUnitVerdictsProps) {
  const supportingClassName =
    emphasis === "marks" ? "text-meta text-muted-foreground" : undefined;
  const columns: CSSProperties = {
    width,
    gridTemplateColumns: `repeat(${answers.length}, minmax(0, 1fr))`,
    columnGap,
  };
  const shownMarks = {
    allowed: answers.some((answer) => answer?.result === "allowed"),
    disallowed: answers.some((answer) => answer?.result === "disallowed"),
  };
  const legendLabels = {
    allowed: labels.allowed,
    disallowed: labels.disallowed,
  };
  return (
    <span className="grid gap-y-1" style={columns}>
      {answers.map((answer, index) => {
        const position = index + 1;
        return (
          <span
            key={position}
            className="row-start-1 grid grid-rows-[1rem_1lh] justify-items-center gap-1"
          >
            {answer === null ? (
              <span />
            ) : (
              <span className="flex">
                <HowToPlayVerdictMark
                  verdict={
                    answer.result === "disallowed" ? "disallowed" : "allowed"
                  }
                />
                <span className="sr-only">
                  {`${getUnitName(position)}: ${labels[answer.result]}`}
                </span>
              </span>
            )}
            {/* 言葉は単位の幅より長いことがあるので、列の幅を変えずに、列の中央から左右へはみ出して置く。 */}
            <span className="relative w-full">
              <span
                className={cn(
                  "absolute top-0 left-1/2 flex -translate-x-1/2 whitespace-nowrap",
                  supportingClassName,
                )}
              >
                <HowToPlayCaptionLayers
                  layers={[
                    ...reasons.map((reason) => ({
                      id: `reason-${reason}`,
                      shown:
                        answer?.result === "disallowed" &&
                        answer.reason === reason,
                      content: (
                        <>
                          <span className="sr-only">・</span>
                          {reason}
                        </>
                      ),
                    })),
                    {
                      id: "done",
                      shown: answer?.result === "done",
                      // 打った後の言葉は印の読み上げで言い終えているので、同じ言葉を2度読ませない。
                      content: <span aria-hidden="true">{labels.done}</span>,
                    },
                  ]}
                />
              </span>
              {/* 読み上げで、単位ごとの答えとわけを区切る。 */}
              {answer === null ? null : <span className="sr-only">。</span>}
            </span>
          </span>
        );
      })}
      {/* 凡例は盤面の幅より長いことがあるので、列の幅を変えずに、盤面の真ん中から左右へはみ出して置く。 */}
      {/* 単位ごとの答えを読み上げで言い終えているので、凡例は読み上げない。 */}
      <span
        aria-hidden="true"
        className="relative col-span-full row-start-2 h-lh"
      >
        <span
          className={cn(
            "absolute top-0 left-1/2 flex -translate-x-1/2 whitespace-nowrap",
            supportingClassName,
          )}
        >
          <HowToPlayMarkLegend labels={legendLabels} shownMarks={shownMarks} />
        </span>
      </span>
    </span>
  );
}
