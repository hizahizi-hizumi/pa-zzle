import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
} from "react";
import {
  changeKotobaAteDraftInputKanaForm,
  chooseKotobaAteDraftInputSlot,
  completeKotobaAteReply,
  eraseKotobaAteDraftInputKana,
  type KotobaAteDraftInputState,
  makeRoomForKotobaAteKana,
  placeKotobaAteDraftInputKana,
  rejectKotobaAteDraftInput,
  rejectUnfinishedKotobaAteDraftInput,
  submitKotobaAteDraftInput,
  waitForKotobaAteDictionary,
} from "@/games/kotoba-ate/play/draft-input";
import type { KotobaAteOperation } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import { useKotobaAteDictionary } from "@/games/kotoba-ate/play/use-kotoba-ate-dictionary";
import type { KotobaAteKanaSource } from "@/games/kotoba-ate/puzzle/draft";
import type {
  KotobaAteAcceptedWords,
  KotobaAteWordLength,
} from "@/games/kotoba-ate/puzzle/word";
import { getNextOperationId } from "@/games/play-sound-effects";

export type KotobaAteDraftInput = {
  prepareForKana: () => void;
  placeKana: (kana: string, source: KotobaAteKanaSource) => void;
  eraseKana: () => void;
  changeKanaForm: () => void;
  chooseSlot: (index: number) => void;
  submitDraft: () => void;
  rejectUnfinishedDraft: () => void;
  completeReply: () => void;
};

export function useKotobaAteDraftInput<State extends KotobaAteDraftInputState>(
  restoredOperation: KotobaAteOperation | null,
  setPlay: Dispatch<SetStateAction<State>>,
  wordLength: KotobaAteWordLength,
  /** 入れる言葉が決まっている場面では、辞書を読まずに、これで受け付けるかを決める。 */
  knownAcceptedWords: KotobaAteAcceptedWords | null = null,
): KotobaAteDraftInput {
  const nextOperationId = useRef(getNextOperationId(restoredOperation));
  const dictionary = useKotobaAteDictionary(wordLength, knownAcceptedWords);

  const loadDictionary = useCallback(() => {
    dictionary.load().then(
      function settleWaitingSubmission(acceptedWords) {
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
  }, [dictionary, setPlay]);

  const loadDictionaryAhead = useEffectEvent(loadDictionary);
  const needsDictionary = knownAcceptedWords === null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: 言葉の長さが変わったら、その長さの辞書を読む。
  useEffect(() => {
    if (needsDictionary) {
      loadDictionaryAhead();
    }
  }, [needsDictionary, wordLength]);

  const placeKana = useCallback(
    (kana: string, source: KotobaAteKanaSource) => {
      const id = nextOperationId.current++;
      setPlay((current) =>
        placeKotobaAteDraftInputKana(current, kana, source, id),
      );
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

  const changeKanaForm = useCallback(() => {
    const id = nextOperationId.current++;
    setPlay((current) => changeKotobaAteDraftInputKanaForm(current, id));
  }, [setPlay]);

  const chooseSlot = useCallback(
    (index: number) => {
      setPlay((current) => chooseKotobaAteDraftInputSlot(current, index));
    },
    [setPlay],
  );

  const rejectUnfinishedDraft = useCallback(() => {
    const id = nextOperationId.current++;
    setPlay((current) => rejectUnfinishedKotobaAteDraftInput(current, id));
  }, [setPlay]);

  const completeReply = useCallback(() => {
    setPlay(completeKotobaAteReply);
  }, [setPlay]);

  const submitDraft = useCallback(() => {
    const submittedAt = Date.now();
    const id = nextOperationId.current++;
    const acceptedWords = dictionary.getLoaded();
    if (acceptedWords !== null) {
      setPlay((current) =>
        submitKotobaAteDraftInput(current, acceptedWords, submittedAt, id),
      );
      return;
    }
    setPlay((current) => waitForKotobaAteDictionary(current, submittedAt, id));
    loadDictionary();
  }, [dictionary, loadDictionary, setPlay]);

  return {
    prepareForKana,
    placeKana,
    eraseKana,
    changeKanaForm,
    chooseSlot,
    submitDraft,
    rejectUnfinishedDraft,
    completeReply,
  };
}
