type FrontAligner = () => Promise<void>;

let aligner: FrontAligner | null = null;

export function registerZukanResultPieceFrontAligner(
  align: FrontAligner,
): () => void {
  aligner = align;
  return function unregister() {
    if (aligner === align) aligner = null;
  };
}

export function alignZukanResultPieceToFront(): Promise<void> | null {
  return aligner?.() ?? null;
}
