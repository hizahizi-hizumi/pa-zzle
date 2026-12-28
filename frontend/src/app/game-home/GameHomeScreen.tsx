import {
  type CSSProperties,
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
import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { GameHomeHeading } from "@/app/game-home/GameHomeScreen/GameHomeHeading";
import {
  GameHomeMenu,
  type GameHomeMenuItem,
} from "@/app/game-home/GameHomeScreen/GameHomeMenu";
import { GameHomeTour } from "@/app/game-home/GameHomeScreen/GameHomeTour";
import { GameLevelOverview } from "@/app/game-home/GameHomeScreen/GameLevelOverview";
import { GameLevelTabs } from "@/app/game-home/GameHomeScreen/GameLevelTabs";
import type { GameLevelSummary } from "@/app/game-home/GameHomeScreen/game-level-summary";
import { useGameHomeLayers } from "@/app/game-home/GameHomeScreen/use-game-home-layers";
import {
  useZukanChangeReveal,
  type ZukanStampProgress,
} from "@/app/game-home/GameHomeScreen/use-zukan-change-reveal";
import { ZukanFilter } from "@/app/game-home/GameHomeScreen/ZukanFilter";
import { ZukanLegend } from "@/app/game-home/GameHomeScreen/ZukanLegend";
import { ZukanProblemDetail } from "@/app/game-home/GameHomeScreen/ZukanProblemDetail";
import {
  countGridColumns,
  ZukanProblemSheet,
} from "@/app/game-home/GameHomeScreen/ZukanProblemSheet";
import { ZukanProblemStatusCounts } from "@/app/game-home/GameHomeScreen/ZukanProblemStatusCounts";
import {
  countZukanNewlySolved,
  getZukanShownProblemStatus,
  getZukanStampSlot,
  type ZukanChangeAppearance,
  type ZukanChangeStage,
} from "@/app/game-home/GameHomeScreen/zukan-change-reveal";
import type { ZukanFilterFeatureAxis } from "@/app/game-home/GameHomeScreen/zukan-filter-appearance";
import { playZukanPlayEntry } from "@/app/game-home/GameHomeScreen/zukan-play-entry";
import { openGameGuide } from "@/app/navigation/game-guide-navigation";
import { openGamePerformance } from "@/app/navigation/performance-navigation";
import { useReturnedView } from "@/app/navigation/returned-view";
import { playPlayStartSound } from "@/components/app-decision-sound";
import { GameSpine } from "@/components/GameSpine";
import type {
  ProblemFeature,
  ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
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
import {
  isDocumentVisible as readDocumentVisible,
  subscribeDocumentVisibility,
} from "@/lib/document-visibility";
import {
  prefersReducedMotion as readPrefersReducedMotion,
  subscribePrefersReducedMotion,
} from "@/lib/motion";
import { isScreenTransitionRunning } from "@/lib/screen-transition";

export type ZukanFeatureAxis = ZukanFeatureAxisSource & {
  display: ProblemFeatureAxisDisplay;
};

export type GameHomeScreenProps = {
  gameId: string;
  gameTitle: string;
  pictogram: GamePictogramSource;
  silhouette: string;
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

  initialFilterConditions?: ZukanFilterConditions;

  initialRevealedDifficulties?: readonly DifficultyLevel[];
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
  silhouette,
  zukan,
  changes,
  initialSelectedProblemId,
  pickRandomProblemId,
  onPlayProblem,
  describeProblem,
  onLevelChangesShown,
  featureAxes,
  findProblemFeatureValues,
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

  const [enteringProblemId, setEnteringProblemId] = useState<ProblemId | null>(
    null,
  );
  const screenRef = useRef<HTMLDivElement>(null);
  const cancelPlayEntryRef = useRef<(() => void) | null>(null);
  const detailRef = useRef<HTMLElement>(null);
  const headerActionsRef = useRef<HTMLDivElement>(null);
  // 画面の行き来で運ばれてくる背表紙とページも一緒に透けてしまうので、行き来の動きの中で開いたときは、画面を浮かび上がらせない。
  const [isCarriedIn] = useState(isScreenTransitionRunning);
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
  const levelSummaries: GameLevelSummary[] = sections.map((section) => {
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
      hasUnseenChanges,
    };
  });
  const shownSolvedCount = levelSummaries.reduce(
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
  const isRevealing =
    openChanges !== undefined && openRevealStatus === undefined;
  // 数え上げていく数の所に詳細が替わって入らないよう、開いているレベルの変化を見せ終えるまで、選んでおいた問題の詳細を出さない。
  const detailProblem = isRevealing ? null : (selected?.problem ?? null);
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
    if (isRevealing) {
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
    if (item === "performance") {
      openGamePerformance(navigate, gameId, openDifficulty);
      return;
    }
    if (item === "filter") {
      handleFilterOpenChange(true);
      return;
    }
    changeLayerOpen(item, true);
  }

  function readSheetColumnCount(): number {
    return countGridColumns(
      scrollerRef.current?.querySelector<HTMLElement>("[role=group]") ?? null,
    );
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

  return (
    <div
      className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col"
      style={
        { "--game-color": pictogram.groundDesign.lineColor } as CSSProperties
      }
    >
      <div
        aria-hidden="true"
        data-browser-surface="self"
        className="pointer-events-none fixed inset-0 -z-10 bg-brand-subtle"
      />
      <div
        ref={screenRef}
        inert={enteringProblemId !== null}
        className={`game-home flex min-h-0 flex-1 flex-col ${isCarriedIn ? "" : "animate-in duration-(--duration-slow) ease-enter fade-in motion-reduce:animate-none"}`}
      >
        <GameHomeHeading gameId={gameId} actionsRef={headerActionsRef}>
          <GameHomeMenu
            buttonRef={menuButtonRef}
            filterConditionCount={filterConditionCount}
            onChoose={handleMenuChoice}
          />
        </GameHomeHeading>
        <GameHomeTour
          isPaused={isRevealing}
          findSolvedSquare={
            selected?.problem.kind === "solved"
              ? () => findSquareElement(scrollerRef.current, selected.index)
              : null
          }
          menuButtonRef={menuButtonRef}
        />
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

        <GameLevelOverview
          levels={levelSummaries}
          openDifficulty={openDifficulty}
          readOpenSheetColumnCount={readSheetColumnCount}
          open={openLayer === "levels"}
          onOpenChange={(open) => changeLayerOpen("levels", open)}
          anchorRef={menuButtonRef}
          onChooseLevel={handleLevelChange}
        />
        <div className="game-home__book">
          <GameSpine
            name={gameTitle}
            pictogram={pictogram}
            silhouetteSvg={silhouette}
            headingRef={titleRef}
            isCarriedBetweenScreens
          />
          <Tabs
            value={openDifficulty}
            onValueChange={handleLevelChange}
            // 矢印キーで選ぶと通り過ぎたレベルの台紙を開いて変化を見せ終えるので、矢印キーではフォーカスだけを動かし、押したときと Enter・Space で選ぶ。
            activationMode="manual"
            className="game-home__contents"
          >
            <div className="game-home__page" data-screen-shared="page">
              <p className="game-home__solved text-supporting text-muted-foreground tabular-nums">
                <span aria-hidden="true">
                  <span className="me-0.5 text-figure text-foreground">
                    {shownSolvedCount}
                  </span>
                  /{zukan.problemCount}
                </span>
                <span className="sr-only">
                  {zukan.problemCount}問中{shownSolvedCount}問を解いた
                </span>
                {isFiltering && (
                  <span data-matched-count="">
                    該当{" "}
                    <span className="font-medium text-foreground">
                      {arrangement.matchedCount}
                    </span>
                    問
                  </span>
                )}
              </p>
              <TabsContent
                value={openDifficulty}
                // 台紙のマスへ Tab で入れるので、見えない囲みを Tab の止まり先にしない。
                tabIndex={-1}
                className="game-home__sheet flex min-h-0 flex-col"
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
                  onSelect={handleSelect}
                  onDeselect={handleDeselect}
                />
              </TabsContent>
            </div>
            <div className="game-home__controls" data-screen-shared="controls">
              <div className="game-home__levels">
                <GameLevelTabs levels={levelSummaries} />
              </div>
              <div ref={statusCountsRef} className="game-home__status-counts">
                <ZukanProblemStatusCounts counts={openStatusCounts} />
              </div>
              <div
                className="game-home__play-random"
                // 問題を選んでいる間は、同じ所に重なるその問題の「遊ぶ」だけを押せるようにする。
                inert={detailProblem !== null}
              >
                <Button
                  ref={playRandomRef}
                  variant="game-color"
                  size="game-ground"
                  onClick={handlePlayRandom}
                >
                  ランダムに遊ぶ
                </Button>
              </div>
              <ZukanProblemDetail
                ref={detailRef}
                problem={detailProblem}
                numberDigitCount={numberDigitCount}
                describeProblem={describeProblem}
                onPlay={handlePlayProblem}
                onClose={closeDetail}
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
