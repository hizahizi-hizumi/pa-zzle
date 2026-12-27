import { Shuffle } from "lucide-react";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { flushSync } from "react-dom";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import type { GamePictogramSource } from "@/components/GamePictogram";
import "@/app/game-home/GameHomeScreen.css";
import { GameHomeHeading } from "@/app/game-home/GameHomeScreen/GameHomeHeading";
import {
  GameHomeMenu,
  type GameHomeMenuItem,
} from "@/app/game-home/GameHomeScreen/GameHomeMenu";
import { GameHomePerformance } from "@/app/game-home/GameHomeScreen/GameHomePerformance";
import {
  type GameLevelCard,
  GameLevelCards,
} from "@/app/game-home/GameHomeScreen/GameLevelCards";
import { useGameHomeLayers } from "@/app/game-home/GameHomeScreen/use-game-home-layers";
import {
  useZukanChangeReveal,
  type ZukanStampProgress,
} from "@/app/game-home/GameHomeScreen/use-zukan-change-reveal";
import { ZukanFilter } from "@/app/game-home/GameHomeScreen/ZukanFilter";
import { ZukanLegend } from "@/app/game-home/GameHomeScreen/ZukanLegend";
import { ZukanMatchedCount } from "@/app/game-home/GameHomeScreen/ZukanMatchedCount";
import {
  isZukanDetailOverlayingSheet,
  ZukanProblemDetail,
} from "@/app/game-home/GameHomeScreen/ZukanProblemDetail";
import { ZukanProblemSheet } from "@/app/game-home/GameHomeScreen/ZukanProblemSheet";
import { ZukanProblemStatusCounts } from "@/app/game-home/GameHomeScreen/ZukanProblemStatusCounts";
import {
  countZukanNewlySolved,
  getZukanShownProblemStatus,
  getZukanStampSlot,
  type ZukanChangeAppearance,
  type ZukanChangeStage,
} from "@/app/game-home/GameHomeScreen/zukan-change-reveal";
import type { ZukanFilterFeatureAxis } from "@/app/game-home/GameHomeScreen/zukan-filter-appearance";
import { countZukanLevelMosaicColumns } from "@/app/game-home/GameHomeScreen/zukan-level-mosaic";
import { playZukanPlayEntry } from "@/app/game-home/GameHomeScreen/zukan-play-entry";
import { openGameGuide } from "@/app/navigation/game-guide-navigation";
import { useReturnedView } from "@/app/navigation/returned-view";
import { playPlayStartSound } from "@/components/app-decision-sound";
import type {
  ProblemFeature,
  ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import type { PlayRecord } from "@/features/records/play-record";
import type { PlayRecordDisplayDefinition } from "@/features/records/ui/play-record-display";
import { getZukanNumberDigitCount } from "@/features/zukan/ui/zukan-number-format";
import { getZukanPiecePath } from "@/features/zukan/ui/zukan-piece-shape";
import {
  countZukanProblemsByStatus,
  type GameZukan,
  type ZukanDifficultySection,
  type ZukanProblem,
  type ZukanProblemStatus,
} from "@/features/zukan/zukan-collection";
import {
  arrangeZukanProblems,
  countZukanFilterConditions,
  countZukanFilterOptions,
  createZukanFilterMatcher,
  createZukanLevelFeaturesCache,
  hasZukanFeatureConditions,
  listZukanPerformanceAxes,
  noZukanFilterConditions,
  type ZukanArrangement,
  type ZukanFeatureAxisSource,
  type ZukanFilterConditions,
  type ZukanLevelFeatures,
} from "@/features/zukan/zukan-filter";
import type {
  ZukanChanges,
  ZukanProblemChange,
} from "@/features/zukan/zukan-last-viewed";
import { findZukanOpenSection } from "@/features/zukan/zukan-open-sheet";
import { type DifficultyLevel, parseDifficultyLevel } from "@/games/difficulty";
import type { ProblemFeatureValue } from "@/games/problem-feature";
import type { ProblemId } from "@/games/problem-id";
import {
  isDocumentVisible as readDocumentVisible,
  subscribeDocumentVisibility,
} from "@/lib/document-visibility";
import {
  prefersReducedMotion as readPrefersReducedMotion,
  subscribePrefersReducedMotion,
} from "@/lib/motion";

export type ZukanFeatureAxis = ZukanFeatureAxisSource & {
  display: ProblemFeatureAxisDisplay;
};

export type GameHomeScreenProps = {
  gameId: string;
  gameTitle: string;
  pictogram: GamePictogramSource;
  zukan: GameZukan;
  changes: ZukanChanges;

  onLevelChangesShown: (difficulty: DifficultyLevel) => void;
  initialSelectedProblemId: ProblemId | null;

  pickRandomProblemId: (difficulty: DifficultyLevel) => ProblemId | null;
  onPlayProblem: (problem: ZukanProblem) => void;

  describeProblem: (problem: ZukanProblem) => readonly ProblemFeature[] | null;

  featureAxes: readonly ZukanFeatureAxis[];
  findProblemFeatureValues: (
    problem: ZukanProblem,
  ) => ReadonlyMap<string, ProblemFeatureValue> | null;

  records: readonly PlayRecord[];

  initialFilterConditions?: ZukanFilterConditions;

  initialRevealedDifficulties?: readonly DifficultyLevel[];
  playRecordDisplay: PlayRecordDisplayDefinition;
};

export type GameHomeScreenInitialStateProps = Pick<
  GameHomeScreenProps,
  "initialFilterConditions" | "initialRevealedDifficulties"
>;

type SelectedProblemKey = { difficulty: DifficultyLevel; problemId: ProblemId };

type SelectedProblem = { problem: ZukanProblem; index: number };

type LevelFilter = {
  difficulty: DifficultyLevel | null;
  conditions: ZukanFilterConditions;
};

const noLevelFilter: LevelFilter = {
  difficulty: null,
  conditions: noZukanFilterConditions,
};

type LeftGameHome = {
  openDifficulty: DifficultyLevel;
  levelFilter: LevelFilter;
  sheetScrollTop: number;
};

/** 離脱の保存で図鑑が導き直されても、絞り込みで並びが変わっても選んだ問題を保つため、ID から引き直す。 */
function findSelectedProblem(
  difficulty: DifficultyLevel,
  problems: readonly ZukanProblem[],
  key: SelectedProblemKey | null,
): SelectedProblem | null {
  if (difficulty !== key?.difficulty) {
    return null;
  }
  const index = problems.findIndex(
    ({ problemId }) => problemId === key.problemId,
  );
  const problem = problems[index];
  return problem ? { problem, index } : null;
}

const noProblems: readonly ZukanProblem[] = [];

const noStatuses: readonly ZukanProblemStatus[] = [];

function listShownStatuses(
  problems: readonly ZukanProblem[],
  pendingChanges: ReadonlyMap<ProblemId, ZukanProblemChange> | undefined,
): ZukanProblemStatus[] {
  return problems.map((problem) =>
    getZukanShownProblemStatus(problem, pendingChanges?.get(problem.problemId)),
  );
}

/**
 * 高さが分かる前の詳細が台紙を覆う高さの見込み（px）。
 * 重ねる詳細の最低の高さ（`ZukanProblemDetail` の 8rem）から、詳細が一緒に覆う「ランダムに遊ぶ」の行の高さ（`size="frame-rail"` のボタンの 2.5rem と、`.game-home__play-random` の上下の余白 16px）を引いた値。
 */
const PENDING_DETAIL_COVER_HEIGHT_PX = 72;

/** `row` が `sheet` より下にあるときだけ、その高さを返す。横向きのスマートフォンと広い画面では、台紙の下に置かない。 */
function getHeightBelowSheet(
  row: HTMLElement | null,
  sheet: HTMLElement | null,
): number {
  if (row === null || sheet === null) return 0;
  const isBelow =
    row.getBoundingClientRect().top >= sheet.getBoundingClientRect().bottom - 1;
  return isBelow ? row.offsetHeight : 0;
}

function findSquareElement(
  scroller: HTMLElement | null,
  index: number,
): HTMLElement | null {
  return (
    scroller?.querySelector<HTMLElement>(`[data-index="${index}"]`) ?? null
  );
}

function arrangeOpenProblems(
  problems: readonly ZukanProblem[],
  conditions: ZukanFilterConditions,
  levelFeatures: ZukanLevelFeatures | null,
): ZukanArrangement {
  return countZukanFilterConditions(conditions) === 0
    ? { problems, matchedCount: problems.length }
    : arrangeZukanProblems(
        problems,
        createZukanFilterMatcher(conditions, levelFeatures),
      );
}

function listFilterFeatureAxes(
  levelFeatures: ZukanLevelFeatures | null,
  featureAxes: readonly ZukanFeatureAxis[],
): ZukanFilterFeatureAxis[] {
  return (levelFeatures?.axes ?? []).flatMap(({ axisId, options }) => {
    const axis = featureAxes.find(({ id }) => id === axisId);
    return axis ? [{ axisId, display: axis.display, options }] : [];
  });
}

function findOpenSection(
  zukan: GameZukan,
  chosenDifficulty: DifficultyLevel | null,
): ZukanDifficultySection {
  const openSection = findZukanOpenSection(zukan, chosenDifficulty);
  if (openSection === null) {
    throw new Error("ゲームのホームを開くには、問題のあるレベルが要る");
  }
  return openSection;
}

function findProblemKey(
  sections: readonly ZukanDifficultySection[],
  problemId: ProblemId | null,
): SelectedProblemKey | null {
  const problem = sections
    .flatMap(({ problems }) => problems)
    .find((candidate) => candidate.problemId === problemId);
  return problem
    ? { difficulty: problem.difficulty, problemId: problem.problemId }
    : null;
}

type LevelRevealStatus = "marked" | "done";

/** 変化を見せる順に、問題の位置を並べる。選んで開いた問題は、その上へ運ばれてきたピースを待たせないよう、先に見せる。 */
function listChangeIndices(
  problems: readonly ZukanProblem[],
  changes: ReadonlyMap<ProblemId, ZukanProblemChange>,
  initialSelectedProblemId: ProblemId | null,
): number[] {
  const indices = problems.flatMap(({ problemId }, index) =>
    changes.has(problemId) ? [index] : [],
  );
  const first = indices.find(
    (index) => problems[index]?.problemId === initialSelectedProblemId,
  );
  return first === undefined
    ? indices
    : [first, ...indices.filter((index) => index !== first)];
}

function getStampStage(
  order: number,
  { startedSlotCount, landedSlotCount }: ZukanStampProgress,
): ZukanChangeStage {
  const slot = getZukanStampSlot(order);
  if (slot < landedSlotCount) {
    return "landed";
  }
  return slot < startedSlotCount ? "stamping" : "waiting";
}

function listChangeStages(
  problems: readonly ZukanProblem[],
  changeIndicesInStampOrder: readonly number[],
  appearance: ZukanChangeAppearance,
  progress: ZukanStampProgress,
): ReadonlyMap<ProblemId, ZukanChangeStage> {
  return new Map(
    changeIndicesInStampOrder.flatMap((index, order) => {
      const problem = problems[index];
      return problem === undefined
        ? []
        : [
            [
              problem.problemId,
              appearance === "marked"
                ? "marked"
                : getStampStage(order, progress),
            ] as const,
          ];
    }),
  );
}

function listPendingChanges(
  changes: ReadonlyMap<ProblemId, ZukanProblemChange> | undefined,
  stages: ReadonlyMap<ProblemId, ZukanChangeStage> | undefined,
): ReadonlyMap<ProblemId, ZukanProblemChange> {
  return new Map(
    [...(changes ?? [])].filter(([problemId]) => {
      const stage = stages?.get(problemId);
      return stage === "waiting" || stage === "stamping";
    }),
  );
}

export function GameHomeScreen({
  gameId,
  gameTitle,
  pictogram,
  zukan,
  changes,
  initialSelectedProblemId,
  pickRandomProblemId,
  onPlayProblem,
  describeProblem,
  onLevelChangesShown,
  featureAxes,
  findProblemFeatureValues,
  records,
  playRecordDisplay,
  initialFilterConditions,
  initialRevealedDifficulties,
}: GameHomeScreenProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const urlProblemId = searchParams.get("problem");
  const urlDifficulty = parseDifficultyLevel(
    searchParams.get("level") ?? undefined,
  );
  const [initialSelectedKey] = useState(() =>
    findProblemKey(zukan.sections, initialSelectedProblemId),
  );
  const scrollerRef = useRef<HTMLDivElement>(null);
  const returnedView = useReturnedView(
    (): LeftGameHome => ({
      openDifficulty,
      levelFilter,
      sheetScrollTop: scrollerRef.current?.scrollTop ?? 0,
    }),
  );
  const [chosenDifficulty, setChosenDifficulty] =
    useState<DifficultyLevel | null>(
      urlDifficulty ??
        initialSelectedKey?.difficulty ??
        returnedView?.openDifficulty ??
        null,
    );
  const [selectedKey, setSelectedKey] = useState<SelectedProblemKey | null>(
    initialSelectedKey,
  );
  // URLはブラウザ履歴の入力、選択stateは即時のユーザー操作と入場時の初期選択を所有する。

  const hasMountedRef = useRef(false);
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      if (urlProblemId === null && urlDifficulty === undefined) return;
    }
    const key = findProblemKey(zukan.sections, urlProblemId);
    setSelectedKey(key);
    if (key !== null) setChosenDifficulty(key.difficulty);
    else if (urlDifficulty !== undefined) setChosenDifficulty(urlDifficulty);
  }, [urlProblemId, urlDifficulty, zukan.sections]);
  const [levelFilter, setLevelFilter] = useState<LevelFilter>(() =>
    initialFilterConditions === undefined
      ? (returnedView?.levelFilter ?? noLevelFilter)
      : {
          difficulty: findOpenSection(zukan, chosenDifficulty).difficulty,
          conditions: initialFilterConditions,
        },
  );
  const { openLayer, menuButtonRef, changeLayerOpen } = useGameHomeLayers();
  const isFilterOpen = openLayer === "filter";
  // 選択肢ごとの数は絞り込みを開くまで見せないので、開くまで数えず、ゲームのホームを開くまでの時間を縮める。閉じる動きの間も数を保つよう、一度開いたら数え続ける。
  const [hasOpenedFilter, setHasOpenedFilter] = useState(false);
  const [revealStatuses, setRevealStatuses] = useState<
    ReadonlyMap<DifficultyLevel, LevelRevealStatus>
  >(
    () =>
      new Map(
        initialRevealedDifficulties?.map(
          (difficulty) => [difficulty, "done"] as const,
        ),
      ),
  );

  const prefersReducedMotion = useSyncExternalStore(
    subscribePrefersReducedMotion,
    readPrefersReducedMotion,
  );
  const isDocumentVisible = useSyncExternalStore(
    subscribeDocumentVisibility,
    readDocumentVisible,
  );

  const [detailOverlayHeight, setDetailOverlayHeight] = useState<number | null>(
    null,
  );
  const [enteringProblemId, setEnteringProblemId] = useState<ProblemId | null>(
    null,
  );
  const screenRef = useRef<HTMLDivElement>(null);
  const cancelPlayEntryRef = useRef<(() => void) | null>(null);
  const playRandomRowRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLElement>(null);
  const headerActionsRef = useRef<HTMLDivElement>(null);
  const statusCountsRef = useRef<HTMLDivElement>(null);
  const playRandomRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const sections = zukan.sections.filter(({ problems }) => problems.length > 0);
  // 離脱はこの画面を描いたあとに保存されることがあるので、難易度を選ぶまでは図鑑から求め直す。
  const openSection = findOpenSection(zukan, chosenDifficulty);
  const openDifficulty = openSection.difficulty;
  // 動きを減らす設定で印を載せて見せたレベルは、設定が変わっても押す演出を始め直さない。
  const openRevealStatus = revealStatuses.get(openDifficulty);
  const openChanges =
    openRevealStatus === "done"
      ? undefined
      : changes.byDifficulty[openDifficulty];
  const openProblems = openSection.problems;
  const filterConditions =
    levelFilter.difficulty === openDifficulty
      ? levelFilter.conditions
      : noZukanFilterConditions;
  const needsLevelFeatures =
    isFilterOpen || hasZukanFeatureConditions(filterConditions);
  const findLevelFeatures = useMemo(
    () => createZukanLevelFeaturesCache(featureAxes, findProblemFeatureValues),
    [featureAxes, findProblemFeatureValues],
  );
  const levelFeatures = useMemo(
    () =>
      needsLevelFeatures
        ? findLevelFeatures(openDifficulty, openProblems)
        : null,
    [openDifficulty, openProblems, needsLevelFeatures, findLevelFeatures],
  );
  const filterConditionCount = countZukanFilterConditions(filterConditions);
  const isFiltering = filterConditionCount > 0;
  const arrangement = useMemo(
    () => arrangeOpenProblems(openProblems, filterConditions, levelFeatures),
    [openProblems, filterConditions, levelFeatures],
  );
  const performanceAxes = useMemo(
    () => listZukanPerformanceAxes(zukan),
    [zukan],
  );
  const countedProblems = hasOpenedFilter ? openProblems : noProblems;
  const filterOptionCounts = useMemo(
    () =>
      countZukanFilterOptions(countedProblems, filterConditions, levelFeatures),
    [countedProblems, filterConditions, levelFeatures],
  );
  const unfilteredOptionCounts = useMemo(
    () =>
      countZukanFilterOptions(
        countedProblems,
        noZukanFilterConditions,
        levelFeatures,
      ),
    [countedProblems, levelFeatures],
  );
  const openAppearance: ZukanChangeAppearance =
    prefersReducedMotion || openRevealStatus === "marked"
      ? "marked"
      : "animated";
  const changeIndicesInStampOrder = useMemo(
    () =>
      openChanges === undefined
        ? []
        : listChangeIndices(
            openProblems,
            openChanges,
            initialSelectedKey?.problemId ?? null,
          ),
    [openProblems, openChanges, initialSelectedKey],
  );

  const detailProblemIndex = openProblems.findIndex(
    ({ problemId }) =>
      selectedKey?.difficulty === openDifficulty &&
      selectedKey.problemId === problemId,
  );

  function finishLevelReveal(
    difficulty: DifficultyLevel,
    status: LevelRevealStatus,
  ) {
    if (revealStatuses.get(difficulty) === undefined) {
      onLevelChangesShown(difficulty);
    }
    setRevealStatuses((statuses) => new Map(statuses).set(difficulty, status));
  }

  const stampProgress = useZukanChangeReveal({
    difficulty:
      openRevealStatus === undefined && isDocumentVisible
        ? openDifficulty
        : null,
    appearance: openAppearance,
    changeIndicesInStampOrder,
    detailProblemIndex: detailProblemIndex === -1 ? null : detailProblemIndex,
    scrollerRef,
    // 印を押す演出を飛ばす操作でも、見出しのボタンやランダム開始はそのまま開けるようにする。
    isClickThroughTarget(target) {
      return (
        target instanceof Node &&
        [headerActionsRef, playRandomRef].some(
          ({ current }) => current?.contains(target) === true,
        )
      );
    },
    onShown(difficulty, appearance) {
      finishLevelReveal(
        difficulty,
        appearance === "marked" ? "marked" : "done",
      );
    },
  });
  const changeStages = useMemo(
    () =>
      openChanges === undefined
        ? undefined
        : listChangeStages(
            openProblems,
            changeIndicesInStampOrder,
            openAppearance,
            stampProgress,
          ),
    [
      openProblems,
      openChanges,
      changeIndicesInStampOrder,
      openAppearance,
      stampProgress,
    ],
  );
  const pendingChanges = listPendingChanges(openChanges, changeStages);

  // 開いていないレベルの縮図は、押していく演出のたびに作り直さないよう、変わるときだけ求める。
  const restingLevelStatuses = useMemo(
    () =>
      new Map(
        zukan.sections.map(({ difficulty, problems }) => {
          const unseenChanges =
            revealStatuses.get(difficulty) === undefined &&
            !prefersReducedMotion
              ? changes.byDifficulty[difficulty]
              : undefined;
          return [
            difficulty,
            listShownStatuses(problems, unseenChanges),
          ] as const;
        }),
      ),
    [zukan, changes, revealStatuses, prefersReducedMotion],
  );
  // 押していく演出が進んだときだけ求め直し、マスを選ぶなどの描き直しでは縮図を作り直さない。
  // biome-ignore lint/correctness/useExhaustiveDependencies: まだ着いていない変化は、見せる変化と今の段階から決まる。
  const openShownStatuses = useMemo(
    () => listShownStatuses(openProblems, pendingChanges),
    [openProblems, openChanges, changeStages],
  );
  const levelCards: GameLevelCard[] = sections.map((section) => {
    const { difficulty, problems, solvedCount } = section;
    const levelChanges = changes.byDifficulty[difficulty];
    const isOpen = section === openSection;
    const hasUnseenChanges =
      levelChanges !== undefined &&
      revealStatuses.get(difficulty) === undefined &&
      !isOpen;

    const unshownNewlySolved = isOpen
      ? countZukanNewlySolved(pendingChanges)
      : hasUnseenChanges && !prefersReducedMotion
        ? countZukanNewlySolved(levelChanges)
        : 0;
    return {
      difficulty,
      problemCount: problems.length,
      shownSolvedCount: solvedCount - unshownNewlySolved,
      shownStatuses: isOpen
        ? openShownStatuses
        : (restingLevelStatuses.get(difficulty) ?? noStatuses),
      columnCount: countZukanLevelMosaicColumns(problems.length),
      hasUnseenChanges,
    };
  });
  const shownSolvedCount = levelCards.reduce(
    (total, level) => total + level.shownSolvedCount,
    0,
  );
  const openStatusCounts = countZukanProblemsByStatus(openProblems, (problem) =>
    getZukanShownProblemStatus(problem, pendingChanges.get(problem.problemId)),
  );
  const selected = findSelectedProblem(
    openDifficulty,
    openProblems,
    selectedKey,
  );
  // 下端に重ねる詳細が押していくマスを隠さないよう、開いているレベルの変化を見せ終えるまで、選んでおいた問題の詳細を出さない。
  const detailProblem =
    openChanges !== undefined && openRevealStatus === undefined
      ? null
      : (selected?.problem ?? null);
  // 変化を見せ終えると選んでおいた問題の詳細が台紙の下端に重なるので、見せている間から、詳細が覆う高さを空けておく。
  // 空けておかないと、詳細が出たときに、色が入ったばかりのマスごと台紙が動く。
  // 詳細を描いてから高さが分かるまでの間も、空けた高さを一度も詰めないよう、見込みの高さを保つ。
  const awaitsDetailHeight = selected !== null && detailOverlayHeight === null;
  const sheetCoveredBottomHeight =
    awaitsDetailHeight && isZukanDetailOverlayingSheet()
      ? PENDING_DETAIL_COVER_HEIGHT_PX
      : (detailOverlayHeight ?? 0);
  const numberDigitCount = getZukanNumberDigitCount(zukan.problemCount);

  const handleSelect = useCallback(
    ({ difficulty, problemId }: ZukanProblem) => {
      // 選んだあとに最後に遊んだレベルが変わっても、選んだ問題の台紙を開いたままにする。
      setChosenDifficulty(difficulty);
      setSelectedKey({ difficulty, problemId });
      setSearchParams(
        { problem: problemId },
        {
          replace: selectedKey !== null,
          state:
            selectedKey === null ? { fromGameSheet: true } : location.state,
        },
      );
    },
    [location.state, selectedKey, setSearchParams],
  );

  const handleDeselect = useCallback(() => {
    setSelectedKey(null);
    if (location.state?.fromGameSheet) navigate(-1);
    else setSearchParams({ level: chosenDifficulty ?? "1" }, { replace: true });
  }, [location.state, navigate, setSearchParams, chosenDifficulty]);

  function closeDetail() {
    if (
      selected !== null &&
      detailRef.current?.contains(document.activeElement)
    ) {
      findSquareElement(scrollerRef.current, selected.index)?.focus({
        preventScroll: true,
      });
    }
    handleDeselect();
  }

  const focusOnOpen = useEffectEvent(() => {
    const target =
      selected === null
        ? titleRef.current
        : findSquareElement(scrollerRef.current, selected.index);
    target?.focus({ preventScroll: true });
  });
  useEffect(() => {
    focusOnOpen();
  }, []);

  const isDetailOpen = detailProblem !== null;
  const closeDetailByEscape = useEffectEvent((event: KeyboardEvent) => {
    // 見方などの開いた層が Escape を受けて閉じたときは、詳細を閉じない。
    if (event.key === "Escape" && !event.defaultPrevented) {
      closeDetail();
    }
  });
  useEffect(() => {
    if (!isDetailOpen) {
      return;
    }
    document.addEventListener("keydown", closeDetailByEscape);
    return () => document.removeEventListener("keydown", closeDetailByEscape);
  }, [isDetailOpen]);

  function finishOpenLevelReveal() {
    if (openChanges !== undefined && openRevealStatus === undefined) {
      finishLevelReveal(openDifficulty, "done");
    }
  }

  function handleLevelChange(value: string) {
    const difficulty = parseDifficultyLevel(value);
    if (difficulty === undefined) {
      return;
    }
    finishOpenLevelReveal();
    setChosenDifficulty(difficulty);
    setSelectedKey(null);
    setSearchParams({ level: difficulty }, { replace: true });

    setLevelFilter(noLevelFilter);
  }

  function handleFilterOpenChange(open: boolean) {
    if (open) {
      finishOpenLevelReveal();
      setHasOpenedFilter(true);
    }
    changeLayerOpen("filter", open);
  }

  function handleMenuChoice(item: GameHomeMenuItem) {
    if (item === "howToPlay") {
      openGameGuide(
        navigate,
        gameId,
        "how-to",
        location.pathname + location.search,
        openDifficulty,
      );
      return;
    }
    if (item === "filter") {
      handleFilterOpenChange(true);
      return;
    }
    changeLayerOpen(item, true);
  }

  function handleFilterConditionsChange(conditions: ZukanFilterConditions) {
    finishOpenLevelReveal();
    setLevelFilter({ difficulty: openDifficulty, conditions });
    if (scrollerRef.current !== null) {
      scrollerRef.current.scrollTop = 0;
    }
  }

  // プレイへ入る動きの途中でほかの画面へ移ったら、離れた先でプレイを始めないよう、動きをやめる。
  useEffect(() => {
    return () => cancelPlayEntryRef.current?.();
  }, []);

  function enterPlay(problem: ZukanProblem, spinsToPiece: boolean) {
    const square = findSquareElement(
      scrollerRef.current,
      openProblems.indexOf(problem),
    );
    const scroller = scrollerRef.current;
    if (square === null || scroller === null) {
      onPlayProblem(problem);
      return;
    }
    setEnteringProblemId(problem.problemId);
    cancelPlayEntryRef.current = playZukanPlayEntry({
      square,
      scroller,
      problemId: problem.problemId,
      piecePath: getZukanPiecePath(square.dataset.pieceShape ?? ""),
      spinsToPiece,
      onEnter() {
        onPlayProblem(problem);
      },
    }).cancel;
  }

  function findRandomProblem(): ZukanProblem | null {
    const problemId = pickRandomProblemId(openDifficulty);
    return (
      openProblems.find((problem) => problem.problemId === problemId) ?? null
    );
  }

  function handlePlayRandom() {
    const problem = findRandomProblem();
    if (problem === null) {
      return;
    }
    playPlayStartSound();
    // 条件に当たらなかった問題は後ろへ並べ替えて薄くしているので、入るピースを今の姿で見せるよう、絞り込みを外す。
    // 入るピースの位置は外したあとの並びで測るので、外した台紙を先に描き切る。
    flushSync(() => {
      finishOpenLevelReveal();
      setLevelFilter(noLevelFilter);
      setSelectedKey(null);
    });
    enterPlay(problem, true);
  }

  function handlePlayProblem(problem: ZukanProblem) {
    enterPlay(problem, false);
  }

  function handleDetailOverlayHeightChange(height: number) {
    // 重ねた詳細は「ランダムに遊ぶ」の行も覆うので、台紙を覆う高さからその行の分を除く。
    setDetailOverlayHeight(
      Math.max(
        height -
          getHeightBelowSheet(playRandomRowRef.current, scrollerRef.current),
        0,
      ),
    );
  }

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col">
      <div
        aria-hidden="true"
        data-browser-surface="self"
        className="pointer-events-none fixed inset-0 -z-10 bg-brand"
      />
      <div
        ref={screenRef}
        inert={enteringProblemId !== null}
        className="game-home flex min-h-0 flex-1 animate-in flex-col duration-(--duration-slow) ease-enter fade-in motion-reduce:animate-none"
      >
        <div className="game-home__frame flex min-h-0 flex-1 flex-col">
          <div
            aria-hidden="true"
            data-screen-shared="frame"
            className="game-home__frame-edge"
          />
          <GameHomeHeading
            gameId={gameId}
            gameTitle={gameTitle}
            pictogram={pictogram}
            shownSolvedCount={shownSolvedCount}
            problemCount={zukan.problemCount}
            titleRef={titleRef}
            actionsRef={headerActionsRef}
          >
            <GameHomeMenu
              buttonRef={menuButtonRef}
              filterConditionCount={filterConditionCount}
              onChoose={handleMenuChoice}
            />
          </GameHomeHeading>
          <ZukanLegend
            open={openLayer === "legend"}
            onOpenChange={(open) => changeLayerOpen("legend", open)}
            statusCountsRef={statusCountsRef}
          />
          <ZukanFilter
            conditions={filterConditions}
            matchedCount={arrangement.matchedCount}
            featureAxes={listFilterFeatureAxes(levelFeatures, featureAxes)}
            performanceAxes={performanceAxes}
            optionCounts={filterOptionCounts}
            unfilteredOptionCounts={unfilteredOptionCounts}
            open={isFilterOpen}
            onOpenChange={handleFilterOpenChange}
            anchorRef={menuButtonRef}
            onConditionsChange={handleFilterConditionsChange}
          />
          <GameHomePerformance
            allRecords={records}
            playRecordDisplay={playRecordDisplay}
            difficulty={openDifficulty}
            open={openLayer === "performance"}
            onOpenChange={(open) => changeLayerOpen("performance", open)}
            anchorRef={menuButtonRef}
          />

          <Tabs
            value={openDifficulty}
            onValueChange={handleLevelChange}
            // 矢印キーで選ぶと通り過ぎたレベルの台紙を開いて変化を見せ終えるので、矢印キーではフォーカスだけを動かし、押したときと Enter・Space で選ぶ。
            activationMode="manual"
            className="mt-1 min-h-0 flex-1 gap-0"
          >
            <GameLevelCards levels={levelCards} />

            {}
            <div
              data-frame-board=""
              className="game-home__board relative grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_--spacing(64)] lg:grid-rows-[auto_auto_minmax(0,1fr)] lg:gap-x-8"
            >
              {/* 当たった数は条件が無い間も場所を取っておくので、条件を付け外ししても状態ごとの数の折り返し方は変わらない。
              状態ごとの数がレベルによって2行に折り返す狭い画面では、レベルを切り替えても台紙が動かないよう、常に2行分を取っておく。 */}
              <div
                ref={statusCountsRef}
                data-screen-content=""
                className="game-home__status-counts col-start-1 row-start-1 flex items-start justify-between gap-x-3 px-2 pt-2 max-[359px]:min-h-11 sm:px-3 sm:pt-3 lg:col-start-2 lg:row-start-2 lg:mt-4 lg:flex-col lg:gap-y-3 lg:rounded-lg lg:bg-background lg:p-4"
              >
                <ZukanProblemStatusCounts counts={openStatusCounts} />
                <ZukanMatchedCount
                  matchedCount={isFiltering ? arrangement.matchedCount : null}
                  problemCount={openProblems.length}
                />
              </div>
              <TabsContent
                value={openDifficulty}
                // 台紙のマスへ Tab で入れるので、見えない囲みを Tab の止まり先にしない。
                tabIndex={-1}
                className="col-start-1 row-start-2 flex min-h-0 flex-col px-2 sm:px-3 lg:row-span-3 lg:row-start-1"
              >
                <ZukanProblemSheet
                  difficulty={openDifficulty}
                  problemsInNumberOrder={openProblems}
                  arrangedProblems={arrangement.problems}
                  shownStatusesInNumberOrder={openShownStatuses}
                  matchedCount={isFiltering ? arrangement.matchedCount : null}
                  numberDigitCount={numberDigitCount}
                  selectedProblemId={selected?.problem.problemId ?? null}
                  enteringProblemId={enteringProblemId}
                  changes={openChanges}
                  changeStages={changeStages}
                  scrollerRef={scrollerRef}
                  returnedScrollTop={returnedView?.sheetScrollTop ?? null}
                  coveredBottomHeight={sheetCoveredBottomHeight}
                  onSelect={handleSelect}
                  onDeselect={handleDeselect}
                />
              </TabsContent>
              <div
                ref={playRandomRowRef}
                data-screen-content=""
                data-frame-foot=""
                data-frame-surface=""
                className="game-home__play-random col-start-1 row-start-3 grid lg:col-start-2 lg:row-start-1"
              >
                <Button
                  ref={playRandomRef}
                  variant="frame-rail"
                  size="frame-rail"
                  onClick={handlePlayRandom}
                >
                  <Shuffle aria-hidden="true" />
                  ランダムに遊ぶ
                </Button>
              </div>
              <ZukanProblemDetail
                ref={detailRef}
                coveredSheetScrollerRef={scrollerRef}
                problem={detailProblem}
                numberDigitCount={numberDigitCount}
                describeProblem={describeProblem}
                onPlay={handlePlayProblem}
                onClose={closeDetail}
                onOverlayHeightChange={handleDetailOverlayHeightChange}
              />
            </div>
          </Tabs>
        </div>
      </div>
    </div>
  );
}

export const _private = {
  listChangeIndices,
  listChangeStages,
  listPendingChanges,
};
