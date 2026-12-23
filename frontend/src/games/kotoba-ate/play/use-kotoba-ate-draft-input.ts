import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
} from "react";
import {
  appendKotobaAteDraftInputKana,
  changeLastKotobaAteDraftInputKanaForm,
  eraseKotobaAteDraftInputKana,
  type KotobaAteDraftInputState,
  makeRoomForKotobaAteKana,
  rejectKotobaAteDraftInput,
  submitKotobaAteDraftInput,
  waitForKotobaAteDictionary,
} from "@/games/kotoba-ate/play/draft-input";
import type { KotobaAteOperation } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import { loadKotobaAteAcceptedWords } from "@/games/kotoba-ate/problem/accepted-words-loader";
import type { KotobaAteAcceptedWords } from "@/games/kotoba-ate/puzzle/word";
import { getNextOperationId } from "@/games/play-sound-effects";

export type KotobaAteDraftInput = {
  prepareForKana: () => void;
  appendKana: (kana: string) => void;
  eraseKana: () => void;
  changeLastKanaForm: () => void;
  submitDraft: () => void;
};

export function useKotobaAteDraftInput<State extends KotobaAteDraftInputState>(
  restoredOperation: KotobaAteOperation | null,
  setPlay: Dispatch<SetStateAction<State>>,
  /** 入れる言葉が決まっている場面では、辞書を読まずに、これで受け付けるかを決める。 */
  knownAcceptedWords: KotobaAteAcceptedWords | null = null,
): KotobaAteDraftInput {
  const nextOperationId = useRef(getNextOperationId(restoredOperation));
  const acceptedWordsRef = useRef(knownAcceptedWords);

  const loadDictionary = useCallback(() => {
    loadKotobaAteAcceptedWords().then(
      function settleWaitingSubmission(acceptedWords) {
        acceptedWordsRef.current = acceptedWords;
        const id = nextOperationId.current++;
        setPlay((current) =>
          current.waitingSubmittedAt === null
            ? current
            : submitKotobaAteDraftInput(
                current,
                acceptedWords,
                current.waitingSubmittedAt,
                id,
              ),
        );
      },
      function rejectWaitingSubmission() {
        const id = nextOperationId.current++;
        setPlay((current) =>
          current.waitingSubmittedAt === null
            ? current
            : rejectKotobaAteDraftInput(current, "dictionary-unavailable", id),
        );
      },
    );
  }, [setPlay]);

  const loadDictionaryAhead = useEffectEvent(loadDictionary);
  const needsDictionary = knownAcceptedWords === null;
  useEffect(() => {
    if (needsDictionary) {
      loadDictionaryAhead();
    }
  }, [needsDictionary]);

  const appendKana = useCallback(
    (kana: string) => {
      const id = nextOperationId.current++;
      setPlay((current) => appendKotobaAteDraftInputKana(current, kana, id));
    },
    [setPlay],
  );

  const prepareForKana = useCallback(() => {
    const id = nextOperationId.current++;
    setPlay((current) => makeRoomForKotobaAteKana(current, id));
  }, [setPlay]);

  const eraseKana = useCallback(() => {
    setPlay(eraseKotobaAteDraftInputKana);
  }, [setPlay]);

  const changeLastKanaForm = useCallback(() => {
    const id = nextOperationId.current++;
    setPlay((current) => changeLastKotobaAteDraftInputKanaForm(current, id));
  }, [setPlay]);

  const submitDraft = useCallback(() => {
    const submittedAt = Date.now();
    const id = nextOperationId.current++;
    const acceptedWords = acceptedWordsRef.current;
    if (acceptedWords !== null) {
      setPlay((current) =>
        submitKotobaAteDraftInput(current, acceptedWords, submittedAt, id),
      );
      return;
    }
    setPlay((current) => waitForKotobaAteDictionary(current, submittedAt, id));
    loadDictionary();
  }, [loadDictionary, setPlay]);

  return {
    prepareForKana,
    appendKana,
    eraseKana,
    changeLastKanaForm,
    submitDraft,
  };
}
