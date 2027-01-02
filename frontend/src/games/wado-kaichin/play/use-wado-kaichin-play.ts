import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useCallback, useMemo, useState } from "react";
import type { Kana } from "@/games/kana";
import {
  applyPlaySession,
  type GamePlay,
  type GameProgress,
} from "@/games/play";
import type { SpeedScoreRule } from "@/games/score";
import {
  createReplay,
  defineGamePlay,
  restoreGamePlay,
  useGamePlay,
} from "@/games/use-game-play";
import type { WadoKaichinDifficulty } from "@/games/wado-kaichin/difficulty";
import type {
  WadoKaichinIdentifiedProblem,
  WadoKaichinProblemIdentity,
} from "@/games/wado-kaichin/problem/problem";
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
  calculateWadoKaichinTimeDeltaMs,
  type WadoKaichinPlayScore,
  wadoKaichinSpeedScoreRule,
} from "@/games/wado-kaichin/score";
import {
  createWadoKaichinSession,
  getWadoKaichinSessionResult,
  placeWadoKaichinSessionKanji,
  type WadoKaichinSession,
  type WadoKaichinSessionResult,
} from "@/games/wado-kaichin/session/session";

export type WadoKaichinResult = WadoKaichinSessionResult & {
  speedRule: SpeedScoreRule;
  timeDeltaMs: number;
  score: WadoKaichinPlayScore;
};

export function createWadoKaichinResult(
  sessionResult: WadoKaichinSessionResult,
): WadoKaichinResult {
  return {
    ...sessionResult,
    speedRule: wadoKaichinSpeedScoreRule,
    timeDeltaMs: calculateWadoKaichinTimeDeltaMs(sessionResult.elapsedMs),
    score: calculateWadoKaichinPlayScore(sessionResult),
  };
}

export type WadoKaichinPlay = GamePlay<
  WadoKaichinDifficulty,
  WadoKaichinProblemIdentity,
  WadoKaichinSession,
  WadoKaichinResult
> & {
  matchedPlaces: readonly WadoKaichinPlace[];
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
  session: WadoKaichinSession;
  progress: GameProgress;
  draft: WadoKaichinReadingDraft;
};

function createPlayState(
  { problem, identity }: WadoKaichinIdentifiedProblem,
  startedAt: number,
): WadoKaichinPlayState {
  return {
    problemIdentity: identity,
    session: createWadoKaichinSession(problem, startedAt),
    progress: "playing",
    draft: emptyWadoKaichinReadingDraft,
  };
}

const wadoKaichinPlayDefinition = defineGamePlay({
  gameId: "wado-kaichin",
  createState: createPlayState,
  createHistoryEntry: null,
  replay: createReplay<WadoKaichinPlayState>(createWadoKaichinSession, {
    draft: emptyWadoKaichinReadingDraft,
  }),
  getSessionResult: getWadoKaichinSessionResult,
  createResult: createWadoKaichinResult,
});

export function useWadoKaichinPlay(
  difficulty: WadoKaichinDifficulty,
  identifiedProblem: WadoKaichinIdentifiedProblem,
  problemId: ProblemId,
  dictionary: WadoKaichinDictionary,
): WadoKaichinPlay {
  const [play, setPlay] = useState(() =>
    restoreGamePlay(wadoKaichinPlayDefinition, identifiedProblem, problemId),
  );
  const gamePlay = useGamePlay(wadoKaichinPlayDefinition, {
    difficulty,
    problemId,
    play,
    setPlay,
  });
  const { session, draft } = play;
  const { surroundings } = session.problem;
  const { center } = session.puzzleState;

  const matchedPlaces = useMemo(
    () =>
      center === null
        ? []
        : listWadoKaichinMatchedPlaces(surroundings, center, dictionary),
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
      setPlay((current) =>
        current.progress === "playing"
          ? {
              ...applyPlaySession(
                current,
                placeWadoKaichinSessionKanji(
                  current.session,
                  kanji,
                  dictionary,
                  placedAt,
                ),
              ),
              draft: markWadoKaichinDraftUsed(current.draft),
            }
          : current,
      );
    },
    [dictionary],
  );

  return {
    ...gamePlay,
    matchedPlaces,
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

export const _private = { createPlayState };
