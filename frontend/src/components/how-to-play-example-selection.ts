import {
  createContext,
  type RefObject,
  useContext,
  useEffect,
  useRef,
} from "react";

type CancelSelection = () => void;

export type HowToPlayExampleSelections = {
  add: (cancel: RefObject<CancelSelection>) => () => void;
  cancelAll: () => boolean;
};

export function createHowToPlayExampleSelections(): HowToPlayExampleSelections {
  const cancels = new Set<RefObject<CancelSelection>>();
  return {
    add(cancel) {
      cancels.add(cancel);
      return () => {
        cancels.delete(cancel);
      };
    },
    cancelAll() {
      if (cancels.size === 0) {
        return false;
      }
      for (const cancel of [...cancels]) {
        cancel.current();
      }
      return true;
    },
  };
}

export const HowToPlayExampleSelectionsContext =
  createContext<HowToPlayExampleSelections | null>(null);

export function useHowToPlayExampleSelection(
  selected: boolean,
  onCancelSelection: () => void,
): void {
  const selections = useContext(HowToPlayExampleSelectionsContext);
  const cancelRef = useRef(onCancelSelection);

  useEffect(() => {
    cancelRef.current = onCancelSelection;
  });

  useEffect(() => {
    if (!selected || selections === null) {
      return;
    }
    return selections.add(cancelRef);
  }, [selected, selections]);
}
