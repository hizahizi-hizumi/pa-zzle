import { type RefObject, useEffect, useRef, useState } from "react";

export type GameHomeLayer = "legend" | "filter" | "performance";

export type GameHomeLayerControl = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  anchorRef: RefObject<HTMLButtonElement | null>;
};

type GameHomeLayers = {
  openLayer: GameHomeLayer | null;
  menuButtonRef: RefObject<HTMLButtonElement | null>;
  changeLayerOpen: (layer: GameHomeLayer, open: boolean) => void;
};

function isFocusLeftByLayer(): boolean {
  const active = document.activeElement;
  return (
    active === null ||
    active === document.body ||
    active.closest('[role="dialog"]') !== null
  );
}

export function useGameHomeLayers(): GameHomeLayers {
  const [openLayer, setOpenLayer] = useState<GameHomeLayer | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const returnsFocusRef = useRef(false);

  // 層はメニューのボタンを Trigger として持たないため、閉じた姿を描いたあとにフォーカスを戻す。
  useEffect(() => {
    if (openLayer === null && returnsFocusRef.current) {
      returnsFocusRef.current = false;
      if (isFocusLeftByLayer()) {
        menuButtonRef.current?.focus();
      }
    }
  }, [openLayer]);

  function changeLayerOpen(layer: GameHomeLayer, open: boolean) {
    if (open) {
      setOpenLayer(layer);
      return;
    }
    returnsFocusRef.current = true;
    setOpenLayer((current) => (current === layer ? null : current));
  }

  return { openLayer, menuButtonRef, changeLayerOpen };
}
