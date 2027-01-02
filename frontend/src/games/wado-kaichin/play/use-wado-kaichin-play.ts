import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useMemo, useRef, useState } from "react";
import type { Kana } from "@/games/kana";
import {
  applyPlaySession,
  type GamePlay,
  type GameProgress,
} from "@/games/play";
import {
  getNextOperationId,
  type SoundOperation,
} from "@/games/play-sound-effects";
import { calculateTimeDeltaMs, type SpeedScoreRule } from "@/games/score";
import {
  createReplay,
  defineGamePlay,
  restoreGamePlay,
  useGamePlay,
} from "@/games/use-game-play";
import type { WadoKaichinDifficulty } from "@/games/wado-kaichin/difficulty";
import type {
  WadoKaichinProblemIdentity,
  WadoKaichinSolveWorkload,
} from "@/games/wado-kaichin/problem/problem";
import type { WadoKaichinPooledProblem } from "@/games/wado-kaichin/problem/problem-pool";
import type { WadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";
import {
  addKanaToWadoKaichinDraft,
  changeKanaFormInWadoKaichinDraft,
  emptyWadoKaichinReadingDraft,
  eraseWadoKaichinDraft,
  getWadoKaichinDraftReading,
  markWadoKaichinDraftUsed,
  typeRomajiInWadoKaichinDraft,
  type WadoKaichinReadingDraft,
} from "@/games/wado-kaichin/puzzle/reading-draft";
import {
  listWadoKaichinMatchedPlaces,
  type WadoKaichinPlace,
} from "@/games/wado-kaichin/puzzle/rules";
import {
  calculateWadoKaichinPlayScore,
  calculateWadoKaichinSpeedScoreRule,
  type WadoKaichinPlayScore,
} from "@/games/wado-kaichin/score";
import {
  createWadoKaichinSession,
  getWadoKaichinSessionResult,
  placeWadoKaichinSessionKanji,
  type WadoKaichinSession,
  type WadoKaichinSessionResult,
} from "@/games/wado-kaichin/session/session";

export type WadoKaichinResult = WadoKaichinSessionResult & {
  workload: WadoKaichinSolveWorkload;
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: WadoKaichinPlayScore;
};

export function createWadoKaichinResult(
  sessionResult: WadoKaichinSessionResult,
  workload: WadoKaichinSolveWorkload,
): WadoKaichinResult {
  const speedRule = calculateWadoKaichinSpeedScoreRule(workload);
  return {
    ...sessionResult,
    workload,
    speedRule,
    timeDeltaMs: calculateTimeDeltaMs(sessionResult.elapsedMs, speedRule),
    score: calculateWadoKaichinPlayScore({ ...sessionResult, workload }),
  };
}

/** 漢字を入れた操作。 */
export type WadoKaichinOperation = SoundOperation & {
  /** 入れた漢字でできた熟語の数。 */
  madeWordCount: number;
};

export type WadoKaichinPlay = GamePlay<
  WadoKaichinDifficulty,
  WadoKaichinProblemIdentity,
  WadoKaichinSession,
  WadoKaichinResult
> & {
  matchedPlaces: readonly WadoKaichinPlace[];
  operation: WadoKaichinOperation | null;
  draft: WadoKaichinReadingDraft;
  /** 打った読みの漢字。 */
  candidates: readonly string[];
  addKana: (kana: Kana) => void;
  typeRomaji: (letter: string) => void;
  changeKanaForm: () => void;
  eraseKana: () => void;
  placeKanji: (kanji: string) => void;
};

type WadoKaichinPlayState = {
  problemIdentity: WadoKaichinProblemIdentity;
  workload: WadoKaichinSolveWorkload;
  session: WadoKaichinSession;
  progress: GameProgress;
  draft: WadoKaichinReadingDraft;
  operation: WadoKaichinOperation | null;
};

function createPlayState(
  { problem, identity, workload }: WadoKaichinPooledProblem,
  startedAt: number,
): WadoKaichinPlayState {
  return {
    problemIdentity: identity,
    workload,
    session: createWadoKaichinSession(problem, startedAt),
    progress: "playing",
    draft: emptyWadoKaichinReadingDraft,
    operation: null,
  };
}

function applyKanji(
  play: WadoKaichinPlayState,
  kanji: string,
  dictionary: WadoKaichinDictionary,
  operationId: number,
  placedAt: number,
): WadoKaichinPlayState {
  if (play.progress !== "playing") {
    return play;
  }
  const session = placeWadoKaichinSessionKanji(
    play.session,
    kanji,
    dictionary,
    placedAt,
  );
  return {
    ...applyPlaySession(play, session),
    draft: markWadoKaichinDraftUsed(play.draft),
    operation:
      session === play.session
        ? play.operation
        : {
            id: operationId,
            madeWordCount: listWadoKaichinMatchedPlaces(
              session.problem.surroundings,
              session.puzzleState.center,
              dictionary,
            ).length,
          },
  };
}

const wadoKaichinPlayDefinition = defineGamePlay({
  gameId: "wado-kaichin",
  createState: createPlayState,
  createHistoryEntry: null,
  replay: createReplay<WadoKaichinPlayState>(createWadoKaichinSession, {
    draft: emptyWadoKaichinReadingDraft,
    operation: null,
  }),
  getSessionResult: getWadoKaichinSessionResult,
  createResult: (sessionResult, { workload }) =>
    createWadoKaichinResult(sessionResult, workload),
});

export function useWadoKaichinPlay(
  difficulty: WadoKaichinDifficulty,
  pooledProblem: WadoKaichinPooledProblem,
  problemId: ProblemId,
  dictionary: WadoKaichinDictionary,
): WadoKaichinPlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(wadoKaichinPlayDefinition, pooledProblem, problemId),
  );
  const gamePlay = useGamePlay(wadoKaichinPlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session, draft, operation } = play;
  const nextOperationId = useRef(getNextOperationId(operation));
  const { surroundings } = session.problem;
  const { center } = session.puzzleState;

  const matchedPlaces = useMemo(
    () => listWadoKaichinMatchedPlaces(surroundings, center, dictionary),
    [surroundings, center, dictionary],
  );

  const editDraft = useCallback(
    (edit: (draft: WadoKaichinReadingDraft) => WadoKaichinReadingDraft) => {
      setPlay((current) =>
        current.progress === "playing"
          ? { ...current, draft: edit(current.draft) }
          : current,
      );
    },
    [],
  );
  const addKana = useCallback(
    (kana: Kana) =>
      editDraft((current) => addKanaToWadoKaichinDraft(current, kana)),
    [editDraft],
  );
  const typeRomaji = useCallback(
    (letter: string) =>
      editDraft((current) => typeRomajiInWadoKaichinDraft(current, letter)),
    [editDraft],
  );
  const changeKanaForm = useCallback(
    () => editDraft(changeKanaFormInWadoKaichinDraft),
    [editDraft],
  );
  const eraseKana = useCallback(
    () => editDraft(eraseWadoKaichinDraft),
    [editDraft],
  );

  const placeKanji = useCallback(
    (kanji: string) => {
      const placedAt = Date.now();
      const operationId = nextOperationId.current++;
      setPlay((current) =>
        applyKanji(current, kanji, dictionary, operationId, placedAt),
      );
    },
    [dictionary],
  );

  return {
    ...gamePlay,
    matchedPlaces,
    operation,
    draft,
    candidates: dictionary.listKanjiByReading(
      getWadoKaichinDraftReading(draft),
    ),
    addKana,
    typeRomaji,
    changeKanaForm,
    eraseKana,
    placeKanji,
  };
}

export const _private = { createPlayState, applyKanji };
