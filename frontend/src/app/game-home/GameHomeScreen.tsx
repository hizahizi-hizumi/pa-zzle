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
import { playZukanPlayEntry } from "@/app/game-home/GameHomeScreen/zukan-play-entry";
import { openGameGuide } from "@/app/navigation/game-guide-navigation";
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
import { countZukanSheetColumns } from "@/features/zukan/ui/zukan-sheet-layout";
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
  pictogramSvg: string;

  pictogramShowcaseSvg?: string;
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

const INITIAL_SHEET_WIDTH_PX = 320;





const PENDING_DETAIL_COVER_HEIGHT_PX = 80;

function getOuterHeight(row: HTMLElement | null): number {
  return row === null
    ? 0
    : row.offsetHeight + Number.parseFloat(getComputedStyle(row).marginTop);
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


function listChangeIndices(
  problems: readonly ZukanProblem[],
  changes: ReadonlyMap<ProblemId, ZukanProblemChange>,
): number[] {
  return problems.flatMap(({ problemId }, index) =>
    changes.has(problemId) ? [index] : [],
  );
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
  changeIndices: readonly number[],
  appearance: ZukanChangeAppearance,
  progress: ZukanStampProgress,
): ReadonlyMap<ProblemId, ZukanChangeStage> {
  return new Map(
    changeIndices.flatMap((index, order) => {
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
  pictogramSvg,
  pictogramShowcaseSvg,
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
  const [chosenDifficulty, setChosenDifficulty] =
    useState<DifficultyLevel | null>(
      urlDifficulty ?? initialSelectedKey?.difficulty ?? null,
    );
  const [selectedKey, setSelectedKey] = useState<SelectedProblemKey | null>(
    initialSelectedKey,
  );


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
      ? noLevelFilter
      : {
          difficulty: findOpenSection(zukan, chosenDifficulty).difficulty,
          conditions: initialFilterConditions,
        },
  );
  const { openLayer, menuButtonRef, changeLayerOpen } = useGameHomeLayers();
  const isFilterOpen = openLayer === "filter";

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
  const [isEnteringPlay, setIsEnteringPlay] = useState(false);

  const [sheetWidthPx, setSheetWidthPx] = useState(INITIAL_SHEET_WIDTH_PX);
  const screenRef = useRef<HTMLDivElement>(null);
  const cancelPlayEntryRef = useRef<(() => void) | null>(null);
  const playRandomRowRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLElement>(null);
  const headerActionsRef = useRef<HTMLDivElement>(null);
  const playRandomRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const sections = zukan.sections.filter(({ problems }) => problems.length > 0);
  const openSection = findOpenSection(zukan, chosenDifficulty);
  const openDifficulty = openSection.difficulty;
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
  const changeIndices = useMemo(
    () =>
      openChanges === undefined
        ? []
        : listChangeIndices(openProblems, openChanges),
    [openProblems, openChanges],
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
    changeIndices,
    scrollerRef,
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
            changeIndices,
            openAppearance,
            stampProgress,
          ),
    [openProblems, openChanges, changeIndices, openAppearance, stampProgress],
  );
  const pendingChanges = listPendingChanges(openChanges, changeStages);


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
      columnCount: countZukanSheetColumns(sheetWidthPx, problems.length),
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

  const detailProblem =
    openChanges !== undefined && openRevealStatus === undefined
      ? null
      : (selected?.problem ?? null);



  const awaitsDetailHeight = selected !== null && detailOverlayHeight === null;
  const sheetCoveredBottomHeight =
    awaitsDetailHeight && isZukanDetailOverlayingSheet()
      ? PENDING_DETAIL_COVER_HEIGHT_PX
      : (detailOverlayHeight ?? 0);
  const numberDigitCount = getZukanNumberDigitCount(zukan.problemCount);

  const handleSelect = useCallback(
    ({ difficulty, problemId }: ZukanProblem) => {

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
    setIsEnteringPlay(true);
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

    setDetailOverlayHeight(
      Math.max(height - getOuterHeight(playRandomRowRef.current), 0),
    );
  }

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col">
      <div
        aria-hidden="true"
        data-browser-surface="self"
        className="pointer-events-none fixed inset-0 -z-10 bg-brand"
      />
      { }
      <div
        ref={screenRef}
        inert={isEnteringPlay}
        className="flex min-h-0 flex-1 animate-in flex-col px-4 pt-1 duration-(--duration-slow) ease-enter fade-in motion-reduce:animate-none sm:px-6 sm:pt-3 lg:pb-6"
      >
        <GameHomeHeading
          gameId={gameId}
          gameTitle={gameTitle}
          pictogramSvg={pictogramSvg}
          pictogramShowcaseSvg={pictogramShowcaseSvg}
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
          anchorRef={menuButtonRef}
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

          activationMode="manual"
          className="mt-2 min-h-0 flex-1 sm:mt-3"
        >
          <GameLevelCards levels={levelCards} />

          {
}
          <div className="relative grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_--spacing(64)] lg:grid-rows-[auto_auto_minmax(0,1fr)] lg:gap-x-8">
            <div
              aria-hidden="true"
              className="col-start-1 row-span-2 row-start-1 bg-background lg:row-span-3 lg:row-start-1"
            />
            { }
            <div
              aria-hidden="true"
              data-screen-shared="frame"
              className="pointer-events-none col-start-1 row-span-2 row-start-1 -m-(--border-width-frame) border-(length:--border-width-frame) border-frame-edge lg:row-span-3 lg:row-start-1"
            />
            {
}
            <div
              data-screen-content=""
              className="col-start-1 row-start-1 flex items-start justify-between gap-x-3 px-2 pt-2 max-[359px]:min-h-11 sm:px-3 sm:pt-3 lg:col-start-2 lg:row-start-2 lg:mt-4 lg:flex-col lg:gap-y-3 lg:rounded-lg lg:bg-background lg:p-4"
            >
              <ZukanProblemStatusCounts counts={openStatusCounts} />
              <ZukanMatchedCount
                matchedCount={isFiltering ? arrangement.matchedCount : null}
                problemCount={openProblems.length}
              />
            </div>
            <TabsContent
              value={openDifficulty}

              tabIndex={-1}
              className="col-start-1 row-start-2 flex min-h-0 flex-col px-2 sm:px-3 lg:row-span-3 lg:row-start-1"
            >
              <ZukanProblemSheet
                difficulty={openDifficulty}
                problemsInNumberOrder={openProblems}
                arrangedProblems={arrangement.problems}
                matchedCount={isFiltering ? arrangement.matchedCount : null}
                numberDigitCount={numberDigitCount}
                selectedProblemId={selected?.problem.problemId ?? null}
                changes={openChanges}
                changeStages={changeStages}
                scrollerRef={scrollerRef}
                coveredBottomHeight={sheetCoveredBottomHeight}
                onWidthChange={setSheetWidthPx}
                onSelect={handleSelect}
                onDeselect={handleDeselect}
              />
            </TabsContent>
            <div
              ref={playRandomRowRef}
              data-screen-content=""
              className="col-start-1 row-start-3 mt-2 grid lg:col-start-2 lg:row-start-1 lg:mt-0"
            >
              <Button ref={playRandomRef} size="lg" onClick={handlePlayRandom}>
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
  );
}

export const _private = { listChangeStages, listPendingChanges };
