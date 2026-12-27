import { type Dispatch, type SetStateAction, useCallback, useRef } from "react";
import {
  changeKotobaAteDraftInputKanaForm,
  chooseKotobaAteDraftInputSlot,
  completeKotobaAteReply,
  eraseKotobaAteDraftInputKana,
  type KotobaAteDraftInputState,
  makeRoomForKotobaAteKana,
  placeKotobaAteDraftInputKana,
  rejectUnfinishedKotobaAteDraftInput,
  submitKotobaAteDraftInput,
} from "@/games/kotoba-ate/play/draft-input";
import type { KotobaAteOperation } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import type { KotobaAteKanaSource } from "@/games/kotoba-ate/puzzle/draft";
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
): KotobaAteDraftInput {
  const nextOperationId = useRef(getNextOperationId(restoredOperation));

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
    setPlay((current) => submitKotobaAteDraftInput(current, submittedAt, id));
  }, [setPlay]);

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
