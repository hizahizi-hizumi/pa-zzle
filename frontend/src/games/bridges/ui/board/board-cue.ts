export type BridgesBoardCue =
  | { kind: "mark"; edge: number; pointed: boolean; recallId: number | null }
  | { kind: "acknowledgement"; edge: number; id: number };

export type BridgesBoardSpotlight = {
  islands: readonly number[];
  edges: readonly number[];
};
