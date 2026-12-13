import { createContext, useContext, useEffect, useId, useRef } from "react";

type MagicSquareExampleSelections = {
  register: (exampleId: string, deselect: () => void) => () => void;
  select: (exampleId: string) => void;
};

export function createMagicSquareExampleSelections(): MagicSquareExampleSelections {
  const deselects = new Map<string, () => void>();
  return {
    register(exampleId, deselect) {
      deselects.set(exampleId, deselect);
      return () => {
        deselects.delete(exampleId);
      };
    },
    select(exampleId) {
      for (const [other, deselect] of deselects) {
        if (other !== exampleId) {
          deselect();
        }
      }
    },
  };
}

export const MagicSquareExampleSelectionsContext =
  createContext<MagicSquareExampleSelections | null>(null);

export function useMagicSquareExampleSelection(
  onDeselect: () => void,
): () => void {
  const selections = useContext(MagicSquareExampleSelectionsContext);
  const exampleId = useId();
  const deselectRef = useRef(onDeselect);

  useEffect(() => {
    deselectRef.current = onDeselect;
  });

  useEffect(
    () => selections?.register(exampleId, () => deselectRef.current()),
    [selections, exampleId],
  );

  return () => selections?.select(exampleId);
}
