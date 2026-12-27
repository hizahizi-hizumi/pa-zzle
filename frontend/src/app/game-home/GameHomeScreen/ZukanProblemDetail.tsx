import { XIcon } from "lucide-react";
import {
  type AnimationEvent,
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import { withPlayStartSound } from "@/components/app-decision-sound";
import { getGameResultStyle } from "@/components/game-result-style";
import type { ProblemFeature } from "@/components/problem-features";
import { Button } from "@/components/ui/button";
import { formatPlayedDate } from "@/features/records/ui/format-played-at";
import { ZukanPieceSwatch } from "@/features/zukan/ui/ZukanPieceSwatch";
import { formatZukanNumber } from "@/features/zukan/ui/zukan-number-format";
import {
  getZukanProblemStatusColorClassName,
  zukanProblemStatusLabels,
} from "@/features/zukan/ui/zukan-problem-status-appearance";
import {
  getZukanProblemStatus,
  type ZukanProblem,
  type ZukanSolvedProblem,
} from "@/features/zukan/zukan-collection";
import { getGameResultLevel } from "@/games/result";
import { formatElapsedTime } from "@/lib/format-elapsed-time";

type ZukanProblemDetailProps = {
  ref: RefObject<HTMLElement | null>;
  problem: ZukanProblem | null;
  numberDigitCount: number;
  describeProblem: (problem: ZukanProblem) => readonly ProblemFeature[] | null;
  onPlay: (problem: ZukanProblem) => void;
  onClose: () => void;
};

function hasRunningAnimation(element: HTMLElement): boolean {
  const { animationName } = getComputedStyle(element);
  return animationName !== "" && animationName !== "none";
}

type ProblemFact = { label: string; value: ReactNode };

function listBestFacts({
  bestScore,
  fastestElapsedMs,
}: ZukanSolvedProblem): ProblemFact[] {
  return [
    {
      label: "最高スコア",
      value: (
        <span
          className={`rounded-sm px-2 font-bold ${getGameResultStyle(getGameResultLevel(bestScore)).markClassName}`}
        >
          {bestScore}点
        </span>
      ),
    },
    { label: "最速", value: formatElapsedTime(fastestElapsedMs) },
  ];
}

function listOtherFacts({
  fewestMoves,
  fewestMistakes,
  firstCompletedAt,
}: ZukanSolvedProblem): ProblemFact[] {
  return [
    ...(fewestMoves === null
      ? []
      : [
          {
            label: "最少手数",
            value: `${fewestMoves.completionMoveCount}手（最短 ${fewestMoves.optimalMoveCount}手）`,
          },
        ]),
    ...(fewestMistakes === null
      ? []
      : [{ label: "最少ミス", value: `${fewestMistakes}回` }]),
    { label: "初クリア", value: formatPlayedDate(firstCompletedAt) },
  ];
}

function renderFacts(facts: readonly ProblemFact[]): ReactNode {
  return facts.map(({ label, value }) => (
    <div key={label} className="flex gap-1 whitespace-nowrap">
      <dt>{label}</dt>
      <dd className="text-foreground">{value}</dd>
    </div>
  ));
}

export function ZukanProblemDetail({
  ref,
  problem,
  numberDigitCount,
  describeProblem,
  onPlay,
  onClose,
}: ZukanProblemDetailProps) {
  // 閉じる動きの間も中身を残すよう、最後に選んでいた問題を閉じ終えるまで持つ。
  const [shownProblem, setShownProblem] = useState(problem);
  if (problem !== null && problem !== shownProblem) {
    setShownProblem(problem);
  }
  const isClosing = problem === null;
  // 初めから選ばれている問題は画面と一緒に現れるので、詳細の登場演出を重ねない。
  const [entersWithMotion, setEntersWithMotion] = useState(problem === null);
  if (isClosing && !entersWithMotion) {
    setEntersWithMotion(true);
  }
  const features = useMemo(
    () => (shownProblem === null ? null : describeProblem(shownProblem)),
    [shownProblem, describeProblem],
  );

  useLayoutEffect(() => {
    const element = ref.current;
    if (isClosing && (element === null || !hasRunningAnimation(element))) {
      setShownProblem(null);
    }
  }, [isClosing, ref]);

  function handleAnimationEnd(event: AnimationEvent<HTMLElement>) {
    if (isClosing && event.target === event.currentTarget) {
      setShownProblem(null);
    }
  }

  if (shownProblem === null) {
    return null;
  }

  const status = getZukanProblemStatus(shownProblem);
  const isSolved = shownProblem.kind === "solved";
  const otherFacts = [
    ...(features ?? []),
    ...(isSolved ? listOtherFacts(shownProblem) : []),
  ];

  return (
    <aside
      ref={ref}
      aria-label="選んだ問題"
      onAnimationEnd={handleAnimationEnd}
      className={`game-home__detail duration-(--duration-fast) motion-reduce:animate-none ${isClosing ? "pointer-events-none animate-out ease-exit fill-mode-forwards fade-out" : entersWithMotion ? "animate-in ease-enter fade-in" : ""}`}
    >
      <div className="game-home__detail-facts text-meta text-muted-foreground tabular-nums">
        <div className="flex items-center gap-x-2 lg:flex-wrap">
          <span
            aria-hidden="true"
            className={`size-5 shrink-0 max-[359px]:hidden ${getZukanProblemStatusColorClassName(status)}`}
          >
            <ZukanPieceSwatch status={status} />
          </span>
          <p className="font-ui text-heading leading-6 whitespace-nowrap text-foreground">
            {formatZukanNumber(shownProblem.number, numberDigitCount)}
          </p>
          {isSolved ? (
            <dl className="flex min-w-0 items-baseline gap-x-2.5 lg:order-last lg:my-2 lg:w-full [&>div:first-child>dt]:sr-only">
              {renderFacts(listBestFacts(shownProblem))}
            </dl>
          ) : (
            <p className="sr-only">{zukanProblemStatusLabels[status]}</p>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            touchTarget="expanded-left"
            aria-label="閉じる"
            className="-me-2 -my-1 ms-auto"
            onClick={onClose}
          >
            <XIcon aria-hidden="true" />
          </Button>
        </div>
        {otherFacts.length > 0 && (
          <dl
            // 別の問題を選んだら、横に送った位置を先頭へ戻す。
            key={shownProblem.problemId}
            className="game-home__other-facts gap-x-3 leading-4.5"
          >
            {renderFacts(otherFacts)}
          </dl>
        )}
      </div>
      <div>
        <Button
          variant="game-color"
          size="game-ground"
          onClick={withPlayStartSound(() => onPlay(shownProblem))}
        >
          遊ぶ
        </Button>
      </div>
    </aside>
  );
}
