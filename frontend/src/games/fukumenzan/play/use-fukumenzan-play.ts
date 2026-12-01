import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FukumenzanDifficulty } from "@/games/fukumenzan/difficulty";
import type {
  FukumenzanProblem,
  FukumenzanProblemIdentity,
} from "@/games/fukumenzan/problem/problem";
import {
  type FukumenzanPooledProblem,
  getFukumenzanPoolSplitCount,
} from "@/games/fukumenzan/problem/problem-pool";
import {
  type FukumenzanWorkload,
  measureFukumenzanWorkload,
} from "@/games/fukumenzan/problem/workload";
import { selectFukumenzanProblemForDifficulty } from "@/games/fukumenzan/problem-selection";
import { listFukumenzanLetters } from "@/games/fukumenzan/puzzle/equation";
import {
  listFukumenzanLeadingZeroLetters,
  listFukumenzanMiscalculatedColumns,
} from "@/games/fukumenzan/puzzle/rules";
import {
  type FukumenzanDigit,
  type FukumenzanPuzzleState,
  fukumenzanDigits,
} from "@/games/fukumenzan/puzzle/state";
import {
  calculateFukumenzanPlayScore,
  calculateFukumenzanSpeedScoreRule,
  type FukumenzanPlayScore,
} from "@/games/fukumenzan/score";
import {
  canRestartFukumenzanSession,
  canUndoFukumenzanSession,
  createFukumenzanSession,
  type FukumenzanSession,
  type FukumenzanSessionResult,
  getFukumenzanSessionResult,
  placeFukumenzanSessionDigit,
  restartFukumenzanSession,
  returnFukumenzanSessionDigit,
  toggleFukumenzanSessionCandidate,
  undoFukumenzanSession,
} from "@/games/fukumenzan/session/session";
import {
  applyPlaySession,
  completePlayClearAnimation,
  type GamePlay,
  type GameProgress,
  type RestartableGamePlay,
  startPlaySession,
  type UndoableGamePlay,
  useSessionElapsedMs,
} from "@/games/play";
import {
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";
import { createProblemId, type ProblemId } from "@/games/problem-id";
import { selectProblemAvoiding } from "@/games/problem-selection";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import { isNonNegativeInteger, isRecordObject } from "@/lib/type-guards";

export type FukumenzanResult = FukumenzanSessionResult & {
  workload: FukumenzanWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: FukumenzanPlayScore;
};

/**
 * 押して選んでいる文字か札。札と文字をどちらの順で押しても、札をその文字に入れる。進行中の挑戦と一緒に残し、遊び方の画面へ
 * 移ってから戻っても、選んだまま続けられるようにする。
 */
export type FukumenzanSelection =
  | { kind: "card"; digit: FukumenzanDigit }
  | { kind: "letter"; letter: number }
  | null;

/** 効果音を鳴らす盤面操作の知らせ。盤面が変わった操作だけを、操作ごとに変わる `id` で知らせる。 */
export type FukumenzanOperation = {
  id: number;
  type: "placed" | "written" | "erased" | "returned";
};

/** 候補を書くか消した後の盤面から、書いたか消したかを決める。 */
export function getFukumenzanCandidateOperationType(
  puzzleState: FukumenzanPuzzleState,
  letter: number,
  digit: FukumenzanDigit,
): "written" | "erased" {
  return puzzleState.candidateDigits[letter]?.includes(digit)
    ? "written"
    : "erased";
}

export type FukumenzanPlay = GamePlay<
  FukumenzanDifficulty,
  FukumenzanProblemIdentity,
  FukumenzanSession,
  FukumenzanResult
> &
  RestartableGamePlay &
  UndoableGamePlay & {
    problem: FukumenzanProblem;
    /** 式に出る文字。盤面の文字の番号はこの並びの位置。 */
    letters: readonly string[];
    puzzleState: FukumenzanPuzzleState;
    leadingZeroLetters: readonly number[];
    /** 一の位から数えた位。 */
    miscalculatedColumns: readonly number[];
    undoCount: number;
    /** 最後に盤面を変えた札・候補の操作。待った・盤面を戻すでは変わらない。 */
    operation: FukumenzanOperation | null;
    /** メモの切り替え。オンの間は、文字と札を押すと、その文字に候補を書くか消す。 */
    notesMode: boolean;
    selection: FukumenzanSelection;
    placeDigit: (letter: number, digit: FukumenzanDigit) => void;
    returnDigit: (letter: number) => void;
    toggleCandidate: (letter: number, digit: FukumenzanDigit) => void;
    toggleNotesMode: () => void;
    setSelection: (selection: FukumenzanSelection) => void;
  };

type FukumenzanPlayState = {
  problemIdentity: FukumenzanProblemIdentity;
  workload: FukumenzanWorkload;
  session: FukumenzanSession;
  progress: GameProgress;
  operation: FukumenzanOperation | null;
  notesMode: boolean;
  selection: FukumenzanSelection;
};

function createPlayState(
  { problem, identity, workload }: FukumenzanPooledProblem,
  startedAt: number,
): FukumenzanPlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createFukumenzanSession(problem, startedAt),
    progress: "playing",
    operation: null,
    notesMode: false,
    selection: null,
  };
}

/** 戻した挑戦の選びを、今の問題の文字と札に当てはまるときだけ使う。 */
function readRestoredSelection(
  value: unknown,
  letterCount: number,
): FukumenzanSelection {
  if (!isRecordObject(value)) {
    return null;
  }
  if (
    value.kind === "letter" &&
    isNonNegativeInteger(value.letter) &&
    value.letter < letterCount
  ) {
    return { kind: "letter", letter: value.letter };
  }
  const digit = fukumenzanDigits.find((candidate) => candidate === value.digit);
  return value.kind === "card" && digit !== undefined
    ? { kind: "card", digit }
    : null;
}

function readRestoredPuzzleState(
  puzzleState: FukumenzanPuzzleState,
): FukumenzanPuzzleState {
  return Array.isArray(puzzleState.candidateDigits)
    ? puzzleState
    : {
        placedDigits: puzzleState.placedDigits,
        candidateDigits: puzzleState.placedDigits.map(() => []),
      };
}

function readRestoredSession(session: FukumenzanSession): FukumenzanSession {
  if (Array.isArray(session.puzzleState.candidateDigits)) {
    return session;
  }
  const {
    crossToggleCount,
    ...current
  }: FukumenzanSession & {
    crossToggleCount?: unknown;
  } = session;
  return {
    ...current,
    puzzleState: readRestoredPuzzleState(session.puzzleState),
    history: session.history.map(readRestoredPuzzleState),
    noteToggleCount: isNonNegativeInteger(crossToggleCount)
      ? crossToggleCount
      : 0,
  };
}

/** プレイ中の結果と、記録から作り直す結果で共用する。 */
export function createFukumenzanResult(
  sessionResult: FukumenzanSessionResult,
  workload: FukumenzanWorkload,
): FukumenzanResult {
  const speedRule = calculateFukumenzanSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateFukumenzanPlayScore({
      elapsedMs: sessionResult.elapsedMs,
      workload,
    }),
  };
}

/** 盤面が変わった操作だけ、効果音の知らせを付ける。 */
function withOperation(
  current: FukumenzanPlayState,
  next: FukumenzanPlayState,
  createOperation: (puzzleState: FukumenzanPuzzleState) => FukumenzanOperation,
): FukumenzanPlayState {
  return next.session.puzzleState === current.session.puzzleState
    ? next
    : { ...next, operation: createOperation(next.session.puzzleState) };
}

function selectProblem(
  difficulty: FukumenzanDifficulty,
  avoidedProblemId: ProblemId | undefined,
): FukumenzanPooledProblem {
  return selectProblemAvoiding(
    (seed) => selectFukumenzanProblemForDifficulty(difficulty, seed),
    avoidedProblemId,
  ).problem;
}

export function useFukumenzanPlay(
  difficulty: FukumenzanDifficulty,
  initialProblem?: FukumenzanPooledProblem,
  avoidedProblemId?: ProblemId,
  playProblemId?: ProblemId,
): FukumenzanPlay {
  // 操作の知らせはその操作のときだけ音が受けるので、戻したプレイには持ち込まない。
  // 作業の量は問題とレベルから決まるので、保存した値を使わず数え直す。
  // 選びは遊び方の画面へ移って戻っても続けられるよう持ち込むが、今の問題の文字と札に当てはまるときだけ使う。
  // × を付けるメモの形で保存したプレイは、× を候補に読み替えられない（意味が逆）ので、メモを空にして札だけを戻す。
  const [play, setPlay] = useState<FukumenzanPlayState>(() => {
    const restored = restorePlayState("fukumenzan", playProblemId, () =>
      createPlayState(
        initialProblem ?? selectProblem(difficulty, avoidedProblemId),
        Date.now(),
      ),
    );
    return {
      ...restored,
      session: readRestoredSession(restored.session),
      workload: measureFukumenzanWorkload(
        restored.session.problem,
        getFukumenzanPoolSplitCount(difficulty),
      ),
      selection: readRestoredSelection(
        restored.selection,
        listFukumenzanLetters(restored.session.problem).length,
      ),
      operation: null,
    };
  });
  useEffect(
    () => savePlayState("fukumenzan", playProblemId, play),
    [playProblemId, play],
  );
  const { session, progress, problemIdentity, workload } = play;
  const elapsedMs = useSessionElapsedMs(session);
  const { problem, puzzleState } = session;

  const nextOperationId = useRef(0);

  const placeDigit = useCallback((letter: number, digit: FukumenzanDigit) => {
    const operatedAt = Date.now();
    const id = nextOperationId.current++;
    setPlay((current) =>
      withOperation(
        current,
        applyPlaySession(
          current,
          placeFukumenzanSessionDigit(
            current.session,
            letter,
            digit,
            operatedAt,
          ),
        ),
        () => ({ id, type: "placed" }),
      ),
    );
  }, []);

  const returnDigit = useCallback((letter: number) => {
    const id = nextOperationId.current++;
    setPlay((current) =>
      withOperation(
        current,
        applyPlaySession(
          current,
          returnFukumenzanSessionDigit(current.session, letter),
        ),
        () => ({ id, type: "returned" }),
      ),
    );
  }, []);

  const toggleCandidate = useCallback(
    (letter: number, digit: FukumenzanDigit) => {
      const id = nextOperationId.current++;
      setPlay((current) =>
        withOperation(
          current,
          applyPlaySession(
            current,
            toggleFukumenzanSessionCandidate(current.session, letter, digit),
          ),
          (puzzleState) => ({
            id,
            type: getFukumenzanCandidateOperationType(
              puzzleState,
              letter,
              digit,
            ),
          }),
        ),
      );
    },
    [],
  );

  const undo = useCallback(() => {
    setPlay((current) =>
      applyPlaySession(current, undoFukumenzanSession(current.session)),
    );
  }, []);

  const restart = useCallback(() => {
    setPlay((current) => {
      const next = applyPlaySession(
        current,
        restartFukumenzanSession(current.session),
      );
      return next === current
        ? current
        : { ...next, notesMode: false, selection: null };
    });
  }, []);

  const replay = useCallback(() => {
    const startedAt = Date.now();
    setPlay((current) => ({
      ...startPlaySession(
        current,
        createFukumenzanSession(current.session.problem, startedAt),
      ),
      notesMode: false,
      selection: null,
    }));
  }, []);

  const toggleNotesMode = useCallback(() => {
    setPlay((current) => ({ ...current, notesMode: !current.notesMode }));
  }, []);

  const setSelection = useCallback((selection: FukumenzanSelection) => {
    setPlay((current) =>
      current.selection === selection ? current : { ...current, selection },
    );
  }, []);

  const startNewProblem = useCallback(() => {
    setPlay(
      createPlayState(
        selectProblem(difficulty, createProblemId(problemIdentity)),
        Date.now(),
      ),
    );
  }, [difficulty, problemIdentity]);

  const completeClearAnimation = useCallback(() => {
    setPlay(completePlayClearAnimation);
  }, []);

  const letters = useMemo(() => listFukumenzanLetters(problem), [problem]);
  const leadingZeroLetters = useMemo(
    () => listFukumenzanLeadingZeroLetters(problem, puzzleState),
    [problem, puzzleState],
  );
  const miscalculatedColumns = useMemo(
    () => listFukumenzanMiscalculatedColumns(problem, puzzleState),
    [problem, puzzleState],
  );

  const result = useMemo(() => {
    const sessionResult = getFukumenzanSessionResult(session);
    return sessionResult
      ? createFukumenzanResult(sessionResult, workload)
      : null;
  }, [session, workload]);

  return {
    difficulty,
    problemIdentity,
    session,
    status: session.status,
    progress,
    startedAt: session.startedAt,
    completedAt: session.clearedAt,
    elapsedMs,
    result,
    problem,
    letters,
    puzzleState,
    leadingZeroLetters,
    miscalculatedColumns,
    undoCount: session.undoCount,
    operation: play.operation,
    notesMode: play.notesMode,
    selection: play.selection,
    canUndo: canUndoFukumenzanSession(session),
    canRestart: canRestartFukumenzanSession(session),
    placeDigit,
    returnDigit,
    toggleCandidate,
    toggleNotesMode,
    setSelection,
    undo,
    restart,
    replay,
    startNewProblem,
    completeClearAnimation,
  };
}
