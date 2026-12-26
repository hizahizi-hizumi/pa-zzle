import { PlayIcon, XIcon } from "lucide-react";
import {
  type AnimationEvent,
  type ReactNode,
  type RefObject,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import { DifficultyLevelPieces } from "@/app/game-home/GameHomeScreen/ZukanProblemDetail/DifficultyLevelPieces";
import { zukanProblemStatusLabels } from "@/app/game-home/GameHomeScreen/zukan-problem-appearance";
import { withPlayStartSound } from "@/components/app-decision-sound";
import { getGameResultStyle } from "@/components/game-result-style";
import type { ProblemFeature } from "@/components/problem-features";
import { Button } from "@/components/ui/button";
import { formatPlayedDate } from "@/features/records/ui/format-played-at";
import { formatZukanNumber } from "@/features/zukan/ui/zukan-number-format";
import {
  getZukanProblemStatus,
  type ZukanProblem,
  type ZukanSolvedProblem,
} from "@/features/zukan/zukan-collection";
import { getDifficultyLabel } from "@/games/difficulty";
import { getGameResultLevel } from "@/games/result";
import { formatElapsedTime } from "@/lib/format-elapsed-time";

type ZukanProblemDetailProps = {
  ref: RefObject<HTMLElement | null>;
  coveredSheetScrollerRef: RefObject<HTMLElement | null>;
  problem: ZukanProblem | null;
  numberDigitCount: number;
  describeProblem: (problem: ZukanProblem) => readonly ProblemFeature[] | null;
  onPlay: (problem: ZukanProblem) => void;
  onClose: () => void;
  onOverlayHeightChange: (height: number) => void;
};

/** クラスの `lg:` で台紙の横へ移すのと同じ境目にする。 */
const OVERLAY_MEDIA_QUERY = "(width < 64rem)";

export function isZukanDetailOverlayingSheet(): boolean {
  return window.matchMedia?.(OVERLAY_MEDIA_QUERY).matches ?? false;
}

/** 選んだマスを含む数行を覆わず残せる高さにする。 */
const UNCOVERED_SHEET_HEIGHT_PX = 64;

/** 解いた問題の詳細が収まる高さで、選ぶ問題を変えても縁が動かないようにする。 */
const MIN_OVERLAY_HEIGHT = "8rem";

function limitOverlayHeight(
  element: HTMLElement,
  coverLimit: HTMLElement | null,
) {
  if (!isZukanDetailOverlayingSheet() || coverLimit === null) {
    element.style.maxHeight = "";
    element.style.minHeight = "";
    return;
  }
  // 出し入れの動きで要素自身は動くので、下端をそろえて置いている囲みの下端を使う。
  const bottom = (element.offsetParent ?? element).getBoundingClientRect()
    .bottom;
  const top =
    coverLimit.getBoundingClientRect().top + UNCOVERED_SHEET_HEIGHT_PX;
  const maxHeight = `${Math.max(bottom - top, 0)}px`;
  element.style.maxHeight = maxHeight;
  // 選ぶ問題で縁を動かさないよう取っている最低の高さより、台紙を残す上限を優先する。
  element.style.minHeight = `min(${MIN_OVERLAY_HEIGHT}, ${maxHeight})`;
}

function hasRunningAnimation(element: HTMLElement): boolean {
  const { animationName } = getComputedStyle(element);
  return animationName !== "" && animationName !== "none";
}

type SolvedProblemFact = { label: string; value: ReactNode };

const factValueClassName =
  "font-ui tabular-nums text-supporting text-foreground";

function listSolvedProblemFacts(
  problem: ZukanSolvedProblem,
): SolvedProblemFact[] {
  const { bestScore, fastestElapsedMs, fewestMoves, fewestMistakes } = problem;
  return [
    {
      label: "最高スコア",
      value: (
        <span
          className={`rounded-sm px-2 font-ui tabular-nums text-supporting font-bold ${getGameResultStyle(getGameResultLevel(bestScore)).markClassName}`}
        >
          {bestScore}点
        </span>
      ),
    },
    {
      label: "最速タイム",
      value: (
        <span className={factValueClassName}>
          {formatElapsedTime(fastestElapsedMs)}
        </span>
      ),
    },
    ...(fewestMoves === null
      ? []
      : [
          {
            label: "最少手数",
            value: (
              <>
                <span className={factValueClassName}>
                  {fewestMoves.completionMoveCount}手
                </span>
                <span>（最短 {fewestMoves.optimalMoveCount}手）</span>
              </>
            ),
          },
        ]),
    ...(fewestMistakes === null
      ? []
      : [
          {
            label: "最少ミス",
            value: (
              <span className={factValueClassName}>{fewestMistakes}回</span>
            ),
          },
        ]),
    { label: "初クリア", value: formatPlayedDate(problem.firstCompletedAt) },
  ];
}

export function ZukanProblemDetail({
  ref,
  coveredSheetScrollerRef,
  problem,
  numberDigitCount,
  describeProblem,
  onPlay,
  onClose,
  onOverlayHeightChange,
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
  const reportOverlayHeight = useEffectEvent(onOverlayHeightChange);

  useLayoutEffect(() => {
    const element = ref.current;
    if (isClosing && (element === null || !hasRunningAnimation(element))) {
      setShownProblem(null);
    }
  }, [isClosing, ref]);

  // 閉じ始めたら重ねていないものとし、閉じる動きと一緒に台紙を下ろせるようにする。
  // 台紙が選んだマスへ一度で寄せられるよう、初回の高さは描画前に知らせる。
  useLayoutEffect(() => {
    const element = ref.current;
    if (isClosing || element === null) {
      return;
    }
    function reportHeight(height: number) {
      reportOverlayHeight(isZukanDetailOverlayingSheet() ? height : 0);
    }
    function limitHeight() {
      if (element !== null) {
        limitOverlayHeight(element, coveredSheetScrollerRef.current);
      }
    }
    limitHeight();
    reportHeight(element.getBoundingClientRect().height);
    const observer = new ResizeObserver(([entry]) => {
      reportHeight(entry?.borderBoxSize[0]?.blockSize ?? 0);
    });
    observer.observe(element);
    window.addEventListener("resize", limitHeight);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", limitHeight);
      reportOverlayHeight(0);
    };
  }, [isClosing, ref, coveredSheetScrollerRef]);

  function handleAnimationEnd(event: AnimationEvent<HTMLElement>) {
    if (isClosing && event.target === event.currentTarget) {
      setShownProblem(null);
    }
  }

  if (shownProblem === null) {
    return null;
  }

  return (
    <aside
      data-screen-content=""
      ref={ref}
      aria-label="選んだ問題"
      onAnimationEnd={handleAnimationEnd}
      className={`game-home__detail absolute inset-x-0 bottom-0 z-10 overflow-y-auto overscroll-contain border-t-(length:--border-width-normal) bg-background px-4 pt-3 pb-[max(--spacing(3),env(safe-area-inset-bottom))] duration-(--duration-normal) motion-reduce:animate-none sm:px-6 lg:static lg:col-start-2 lg:row-start-3 lg:mt-4 lg:flex lg:max-h-[calc(100%-1rem)] lg:min-h-0 lg:animate-none lg:flex-col lg:self-start lg:overflow-hidden lg:rounded-lg lg:border-0 lg:p-4 ${isClosing ? "pointer-events-none animate-out ease-exit fill-mode-forwards slide-out-to-bottom" : entersWithMotion ? "animate-in ease-enter slide-in-from-bottom" : ""}`}
    >
      <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-2 gap-y-2 lg:mx-0 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_auto] lg:grid-rows-[auto_minmax(0,1fr)_auto] lg:gap-y-4">
        <div className="min-w-0 lg:col-span-full">
          <p className="flex flex-wrap items-center gap-x-2">
            <span className="flex items-center gap-2">
              <span className="font-ui tabular-nums text-supporting">
                {formatZukanNumber(shownProblem.number, numberDigitCount)}
              </span>
              <DifficultyLevelPieces level={shownProblem.difficulty} />
            </span>
            <span className="whitespace-nowrap text-meta text-muted-foreground">
              {getDifficultyLabel(shownProblem.difficulty)}
            </span>
          </p>
          {features !== null && features.length > 0 && (
            <dl className="flex flex-wrap gap-x-3 text-meta text-muted-foreground tabular-nums">
              {features.map(({ label, value }) => (
                <div key={label} className="flex gap-1 whitespace-nowrap">
                  <dt>{label}</dt>
                  <dd className="text-foreground">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        <div className="lg:order-last lg:grid">
          <Button onClick={withPlayStartSound(() => onPlay(shownProblem))}>
            <PlayIcon aria-hidden="true" />
            遊ぶ
          </Button>
        </div>
        {/* PC の狭い列では番号の横に置くと難易度が折り返すため。 */}
        <div className="lg:order-last">
          <Button
            variant="ghost"
            size="icon"
            touchTarget="expanded"
            aria-label="閉じる"
            onClick={onClose}
          >
            <XIcon aria-hidden="true" />
          </Button>
        </div>
        {shownProblem.kind === "solved" ? (
          <dl // 高さが足りないときは成績だけを送らせ、「遊ぶ」と閉じるをいつも見せる。
            className="col-span-full grid grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1.5 text-meta text-muted-foreground tabular-nums min-[360px]:grid-cols-[auto_auto_auto_minmax(0,1fr)] min-[360px]:gap-x-3 lg:max-h-full lg:grid-cols-[auto_minmax(0,1fr)] lg:overflow-y-auto"
          >
            {listSolvedProblemFacts(shownProblem).map(({ label, value }) => (
              <div
                key={label}
                className="col-span-2 grid grid-cols-subgrid items-center"
              >
                <dt>{label}</dt>
                <dd className="flex flex-wrap items-baseline justify-self-start whitespace-nowrap">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="col-span-full text-supporting text-muted-foreground">
            {zukanProblemStatusLabels[getZukanProblemStatus(shownProblem)]}
          </p>
        )}
      </div>
    </aside>
  );
}
