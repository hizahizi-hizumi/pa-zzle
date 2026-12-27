type HeldPiece = {
  fallTo: (
    /** マスのピースを 1 とする大きさ。 */
    scale: number,
    timing: { duration: number; easing: string },
  ) => Animation;
  letGo: () => void;
};

const heldPieces = new WeakMap<Element, HeldPiece>();

/** 運んできたピースをマスの上に浮かせたままにし、続きを、マスに押す演出へ任せる。 */
export function holdZukanPieceOver(square: Element, piece: HeldPiece): void {
  heldPieces.set(square, piece);
}

export function isZukanPieceHeldOver(square: Element): boolean {
  return heldPieces.has(square);
}

/** 浮かせておいたピースを引き取る。引き取った側が、落としてから手放す。 */
export function takeHeldZukanPiece(square: Element): HeldPiece | null {
  const held = heldPieces.get(square) ?? null;
  heldPieces.delete(square);
  return held;
}
