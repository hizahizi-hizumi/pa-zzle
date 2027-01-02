import {
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { BRIDGES_DISPLAY_NAME } from "@/games/bridges/display-name";
import type { BridgesEdgeNotice } from "@/games/bridges/play/use-bridges-play";
import {
  type BridgesBoard as BridgesBoardState,
  type BridgesDirection,
  findBridgesEdgeToward,
  getBridgesNetwork,
} from "@/games/bridges/puzzle/board";
import {
  type BridgesIslandStatus,
  countBridgesIslandBridges,
} from "@/games/bridges/puzzle/rules";
import type { BridgeCount } from "@/games/bridges/puzzle/state";
import { cycleBridgesEdge } from "@/games/bridges/puzzle/transitions";
import { BridgesBoardCues } from "@/games/bridges/ui/board/BridgesBoard/BridgesBoardCues";
import {
  BridgesFigure,
  type BridgesFigureChange,
  type BridgesFigureGuide,
  type BridgesPreview,
  HOVER_GHOST_OPACITY,
} from "@/games/bridges/ui/board/BridgesFigure";
import type {
  BridgesBoardCue,
  BridgesBoardSpotlight,
} from "@/games/bridges/ui/board/board-cue";
import {
  type BoardPoint,
  type BoardTarget,
  createBoardView,
  type DragAim,
  findBoardTarget,
  findDragAim,
  findEdgeBetween,
  findIslandToward,
  getIslandCenter,
  ISLAND_HIT_RADIUS,
  isPointInEdgeBand,
  isPointOnIsland,
  toBoardPoint,
  toViewPoint,
} from "@/games/bridges/ui/board/board-geometry";
import { flashBlockingBridges } from "@/games/bridges/ui/board/flash-blocking-bridges";
import { playBridgeMotion } from "@/games/bridges/ui/board/play-bridge-motion";
import { playClearWipe } from "@/games/bridges/ui/board/play-clear-wipe";
import { cn } from "@/lib/utils";

type BridgesBoardProps = {
  board: BridgesBoardState;
  bridges: readonly BridgeCount[];
  islandStatuses: readonly BridgesIslandStatus[];
  edgeNotice: BridgesEdgeNotice | null;

  clearing: boolean;
  solved?: boolean;
  interactionDisabled: boolean;

  cues?: readonly BridgesBoardCue[];

  guidedEdges?: readonly number[];
  touchScrollLock?: "board" | "islands";

  spotlight?: BridgesBoardSpotlight | null;

  onCycleEdge: (edge: number, gesture: BridgesEdgeGesture) => void;

  onCycleEdgeBackward?: (edge: number) => void;

  onIneffectivePress?: (kind: "candidates" | "missed") => void;

  onSelectIsland?: (island: number | null) => void;
  selectedIsland?: number | null;
  onClearAnimationComplete: () => void;
};

export type BridgesEdgeGesture = "edge" | "drag" | "islands" | "keyboard";

type Press =
  | {
      kind: "edge";
      pointerId: number;
      edge: number;
      origin: number;
      armed: boolean;
    }
  | {
      kind: "island";
      pointerId: number;
      island: number;
      pairedEdge: number | null;
      left: boolean;
      aim: DragAim | null;
    };

type Hover = {
  board: BridgesBoardState;
  edge: number | null;
  island: number | null;
  candidates: readonly [number, number] | null;
  /** 架けたばかりの橋に、次に押すとどうなるかの予告を重ねると、架けた橋がその姿に見えない。別の所を指すまで予告しない。 */
  justCycled?: boolean;
};

type CandidatePress = {
  board: BridgesBoardState;
  edges: readonly [number, number];
};

export const COMPACT_CELL_PX = 37;

const TOUCH_TARGET_MIN_PX = 44;

const CANDIDATE_HINT_MS = 1_200;

const islandStatusLabels = {
  short: "",
  exact: " ちょうど",
  over: " 多すぎ",
} as const satisfies Record<BridgesIslandStatus, string>;

const arrowKeyDirections: Readonly<Record<string, BridgesDirection>> = {
  ArrowUp: "up",
  ArrowRight: "right",
  ArrowDown: "down",
  ArrowLeft: "left",
};

function findIslandButton(
  boardElement: HTMLElement,
  island: number,
): HTMLButtonElement | null {
  return boardElement.querySelector(`button[data-island="${island}"]`);
}

function findNearerEnd(
  board: BridgesBoardState,
  edge: number,
  point: BoardPoint,
): number {
  const { from, to } = getBridgesNetwork(board).edges[edge]!;
  function distanceTo(island: number) {
    const center = getIslandCenter(board.islands[island]!);
    return Math.hypot(point.x - center.x, point.y - center.y);
  }
  return distanceTo(from) <= distanceTo(to) ? from : to;
}

/** 描いている橋と、その姿にした直前の1手。 */
type ShownBridges = {
  board: BridgesBoardState;
  bridges: readonly BridgeCount[];
  islandStatuses: readonly BridgesIslandStatus[];
  changeCount: number;
  change: BridgesFigureChange | null;
};

/** 別の問題・最初からのやり直しのように2つ以上の辺が替わるときは、1手ではないので動かさない。 */
function advanceShownBridges(
  shown: ShownBridges,
  board: BridgesBoardState,
  bridges: readonly BridgeCount[],
  islandStatuses: readonly BridgesIslandStatus[],
  getPreview: (edge: number) => BridgesPreview | null,
): ShownBridges {
  const sameBoard = shown.board === board;
  const changedEdges = sameBoard
    ? bridges.flatMap((count, edge) =>
        count === shown.bridges[edge] ? [] : [edge],
      )
    : [];
  if (sameBoard && changedEdges.length === 0) {
    return shown;
  }
  const changeCount = shown.changeCount + 1;
  const [edge] = changedEdges;
  return {
    board,
    bridges,
    islandStatuses,
    changeCount,
    change:
      edge === undefined || changedEdges.length > 1
        ? null
        : {
            id: changeCount,
            edge,
            previousCount: shown.bridges[edge]!,
            previousIslandStatuses: shown.islandStatuses,
            preview: getPreview(edge),
          },
  };
}

/** 別の問題へ移った後は、前の盤面の島を今の盤面に当てはめない。 */
type IslandsOnBoard = { board: BridgesBoardState; islands: readonly number[] };

function cancelAll(animations: readonly Animation[]): void {
  for (const animation of animations) {
    animation.cancel();
  }
}

export function BridgesBoard({
  board,
  bridges,
  islandStatuses,
  edgeNotice,
  clearing,
  solved = clearing,
  interactionDisabled,
  cues = [],
  guidedEdges = [],
  touchScrollLock = "board",
  spotlight = null,
  onCycleEdge,
  onCycleEdgeBackward,
  onIneffectivePress,
  onSelectIsland,
  selectedIsland: controlledSelectedIsland,
  onClearAnimationComplete,
}: BridgesBoardProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  const figureRef = useRef<SVGSVGElement>(null);

  const [motionOrigin, setMotionOrigin] = useState<{
    edge: number;
    island: number;
    preview: BridgesPreview | null;
  } | null>(null);
  const [shownBridges, setShownBridges] = useState<ShownBridges>({
    board,
    bridges,
    islandStatuses,
    changeCount: 0,
    change: null,
  });
  const nextShownBridges = advanceShownBridges(
    shownBridges,
    board,
    bridges,
    islandStatuses,
    // 待ったで橋が戻ったときは、前にその辺を操作したときの予告を当てはめない。
    (edge) =>
      edgeNotice?.change === "changed" && motionOrigin?.edge === edge
        ? motionOrigin.preview
        : null,
  );
  if (nextShownBridges !== shownBridges) {
    setShownBridges(nextShownBridges);
  }
  const { change } = nextShownBridges;
  const [press, setPress] = useState<Press | null>(null);
  /** タッチの長押しで届く contextmenu を右クリックと取り違えないために持つ。 */
  const lastPointerType = useRef<string | null>(null);
  const [selection, setSelection] = useState<IslandsOnBoard | null>(null);
  function changeSelection(next: IslandsOnBoard | null) {
    setSelection(next);
    onSelectIsland?.(next?.islands[0] ?? null);
  }
  const [candidatePress, setCandidatePress] = useState<CandidatePress | null>(
    null,
  );
  const [focusTarget, setFocusTarget] = useState(0);
  // 別の問題へ移ると島の数が減ることがあるので、描画のたびに今の盤面の島へ丸める。
  const focusedIsland = Math.min(focusTarget, board.islands.length - 1);
  const [keyboardFocused, setKeyboardFocused] = useState(false);
  const [hover, setHover] = useState<Hover | null>(null);
  const [boardWidth, setBoardWidth] = useState<number | null>(null);
  const view = createBoardView(board);
  const compact =
    boardWidth !== null && boardWidth / view.width < COMPACT_CELL_PX;
  const network = getBridgesNetwork(board);
  // 島を押せる範囲まで指の入力範囲で覆う。
  const islandScrollLockSize = `${Math.max(
    TOUCH_TARGET_MIN_PX,
    boardWidth === null ? 0 : (boardWidth / view.width) * ISLAND_HIT_RADIUS * 2,
  )}px`;
  const ownSelectedIsland =
    selection?.board === board ? selection.islands[0]! : null;
  const selectedIsland = interactionDisabled
    ? null
    : controlledSelectedIsland === undefined
      ? ownSelectedIsland
      : controlledSelectedIsland;
  const islandBridgeCounts = countBridgesIslandBridges(board, { bridges });
  const blockingEdges =
    edgeNotice?.change === "blocked" ? edgeNotice.crossingEdges : [];
  const currentHover =
    hover?.board === board && press === null && !interactionDisabled
      ? hover
      : null;
  function isBlocked(edge: number) {
    return cycleBridgesEdge(board, { bridges }, edge).kind === "blocked";
  }
  const pressedIsland = press?.kind === "island" ? press.island : null;
  const draggingIsland =
    press?.kind === "island" && press.left ? press.island : null;
  const guideIsland =
    draggingIsland ??
    selectedIsland ??
    pressedIsland ??
    currentHover?.island ??
    null;
  const aim = press?.kind === "island" ? press.aim : null;
  const pressedEdge =
    press?.kind === "edge"
      ? press.armed
        ? press.edge
        : null
      : press?.kind === "island" && !press.left
        ? press.pairedEdge
        : null;
  const guide: BridgesFigureGuide | null =
    guideIsland === null
      ? null
      : {
          island: guideIsland,
          edges: network.islandEdges[guideIsland]!.filter(
            (edge) => !isBlocked(edge),
          ),
          aimEdge: aim?.edge ?? null,
          previewEdge:
            aim?.cyclesOnRelease && !isBlocked(aim.edge) ? aim.edge : null,
        };
  const pointedEdge = currentHover?.edge ?? null;
  const candidateEdges =
    currentHover?.candidates ??
    (candidatePress?.board === board && !interactionDisabled
      ? candidatePress.edges
      : null);
  const hoverEdge =
    pointedEdge !== null &&
    currentHover?.justCycled !== true &&
    !isBlocked(pointedEdge)
      ? pointedEdge
      : null;

  function getOriginIsland(edge: number): number {
    return motionOrigin?.edge === edge
      ? motionOrigin.island
      : network.edges[edge]!.from;
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: 橋が替わるたびに1度だけ動かし、盤面の大きさが変わっただけでは動かさない。
  useLayoutEffect(() => {
    if (change === null) {
      return;
    }
    const animations = playBridgeMotion(
      figureRef.current,
      view,
      change.edge,
      getOriginIsland(change.edge),
    );
    return () => cancelAll(animations);
  }, [change]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 阻まれた知らせのたびに1度だけ返す。
  useLayoutEffect(() => {
    if (edgeNotice?.change !== "blocked") {
      return;
    }
    const { from, to } = network.edges[edgeNotice.edge]!;
    const island = getOriginIsland(edgeNotice.edge);
    const start = getIslandCenter(board.islands[island]!);
    const end = getIslandCenter(board.islands[island === from ? to : from]!);
    const animations = flashBlockingBridges(figureRef.current, island, {
      x: Math.sign(end.x - start.x),
      y: Math.sign(end.y - start.y),
    });
    return () => cancelAll(animations);
  }, [edgeNotice]);

  useLayoutEffect(() => {
    const element = boardRef.current;
    if (!element || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        setBoardWidth(entry.contentRect.width);
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (candidatePress === null) {
      return;
    }
    const timer = window.setTimeout(
      () => setCandidatePress(null),
      CANDIDATE_HINT_MS,
    );
    return () => window.clearTimeout(timer);
  }, [candidatePress]);

  // メニューやダイアログは盤面の外へ描かれるので、そこでの Esc（ダイアログを閉じる操作）は盤面へ流さない。
  const hasSelection = selectedIsland !== null;
  const clearSelection = useEffectEvent(function clearSelection() {
    changeSelection(null);
    setCandidatePress(null);
  });
  useEffect(() => {
    if (!hasSelection && candidatePress === null) {
      return;
    }
    function isOutsideBoard(target: EventTarget | null): boolean {
      return !(target instanceof Node && boardRef.current?.contains(target));
    }
    function handlePointerDownOutside(event: PointerEvent) {
      if (isOutsideBoard(event.target)) {
        clearSelection();
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      const { target } = event;
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        (target !== document.body && isOutsideBoard(target))
      ) {
        return;
      }
      clearSelection();
    }
    document.addEventListener("pointerdown", handlePointerDownOutside, true);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener(
        "pointerdown",
        handlePointerDownOutside,
        true,
      );
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [hasSelection, candidatePress]);

  // 境目が通る前の、完成の姿を1コマも見せないよう、描いた直後に演出を始める。
  // biome-ignore lint/correctness/useExhaustiveDependencies: `view` は `board` から作る。
  useLayoutEffect(() => {
    if (!clearing) {
      return;
    }
    return playClearWipe(figureRef.current, view, onClearAnimationComplete);
  }, [board, clearing, onClearAnimationComplete]);

  function readBoardPoint(event: {
    currentTarget: HTMLElement;
    clientX: number;
    clientY: number;
  }): BoardPoint {
    const frame = event.currentTarget.getBoundingClientRect();
    return toBoardPoint(view, frame, event.clientX, event.clientY);
  }

  function findPressTarget(point: BoardPoint): BoardTarget | null {
    const guidedEdge = guidedEdges.find((edge) =>
      isPointInEdgeBand(board, edge, point),
    );
    return guidedEdge === undefined
      ? findBoardTarget(board, point)
      : { kind: "edge", edge: guidedEdge };
  }

  /** 今見せている、`edge` の予告。 */
  function getPreview(edge: number): BridgesPreview | null {
    if (guide?.previewEdge === edge || pressedEdge === edge) {
      return { opacity: 1, aimed: true };
    }
    return hoverEdge === edge
      ? { opacity: HOVER_GHOST_OPACITY, aimed: false }
      : null;
  }

  function cycleEdge(
    edge: number,
    originIsland: number,
    gesture: BridgesEdgeGesture,
    direction: "forward" | "backward" = "forward",
  ) {
    setMotionOrigin({ edge, island: originIsland, preview: getPreview(edge) });
    setCandidatePress(null);
    changeSelection(null);
    setHover((current) =>
      current?.edge === edge ? { ...current, justCycled: true } : current,
    );
    if (direction === "backward") {
      onCycleEdgeBackward?.(edge);
    } else {
      onCycleEdge(edge, gesture);
    }
  }

  function rejectPress() {
    changeSelection(null);
    onIneffectivePress?.("missed");
  }

  function showCandidates(edges: readonly [number, number]) {
    changeSelection(null);
    setCandidatePress({ board, edges });
    onIneffectivePress?.("candidates");
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    lastPointerType.current = event.pointerType;
    const isMainButton = event.pointerType !== "mouse" || event.button === 0;
    if (interactionDisabled || !event.isPrimary || !isMainButton || press) {
      return;
    }
    const point = readBoardPoint(event);
    const target = findPressTarget(point);
    setCandidatePress(null);
    if (target === null) {
      rejectPress();
      return;
    }
    // 見えない島のボタンへ focus を移さず、マウスの選択やドラッグも始めない。
    event.preventDefault();
    if (target.kind === "ambiguous") {
      showCandidates(target.ascendingEdges);
      return;
    }
    event.currentTarget.setPointerCapture?.(event.pointerId);
    if (target.kind === "edge") {
      setPress({
        kind: "edge",
        pointerId: event.pointerId,
        edge: target.edge,
        origin: findNearerEnd(board, target.edge, point),
        armed: true,
      });
      return;
    }
    setPress({
      kind: "island",
      pointerId: event.pointerId,
      island: target.island,
      pairedEdge:
        selectedIsland === null || selectedIsland === target.island
          ? null
          : findEdgeBetween(board, selectedIsland, target.island),
      left: false,
      aim: null,
    });
  }

  function findHover(point: BoardPoint): Hover | null {
    const target = findBoardTarget(board, point);
    if (target === null) {
      return null;
    }
    if (target.kind === "ambiguous") {
      return {
        board,
        edge: null,
        island: null,
        candidates: target.ascendingEdges,
      };
    }
    if (target.kind === "edge") {
      return { board, edge: target.edge, island: null, candidates: null };
    }
    if (selectedIsland === null) {
      return { board, edge: null, island: target.island, candidates: null };
    }
    const edge =
      selectedIsland === target.island
        ? null
        : findEdgeBetween(board, selectedIsland, target.island);
    return edge === null
      ? null
      : { board, edge, island: null, candidates: null };
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (press === null && event.pointerType === "mouse") {
      const next = interactionDisabled
        ? null
        : findHover(readBoardPoint(event));
      if (
        next?.edge !== hover?.edge ||
        next?.island !== hover?.island ||
        next?.candidates !== hover?.candidates
      ) {
        setHover(next);
      }
      return;
    }
    if (press?.pointerId !== event.pointerId) {
      return;
    }
    const point = readBoardPoint(event);
    if (press.kind === "edge") {
      const target = findPressTarget(point);
      const armed = target?.kind === "edge" && target.edge === press.edge;
      if (armed !== press.armed) {
        setHover(null);
        setPress({ ...press, armed });
      }
      return;
    }
    const left = press.left || !isPointOnIsland(board, press.island, point);
    if (left && !press.left) {
      changeSelection(null);
      setHover(null);
    }
    const next = left ? findDragAim(board, press.island, point) : null;
    if (
      left !== press.left ||
      next?.edge !== press.aim?.edge ||
      next?.cyclesOnRelease !== press.aim?.cyclesOnRelease
    ) {
      setPress({ ...press, left, aim: next });
    }
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (press?.pointerId !== event.pointerId) {
      return;
    }
    setPress(null);
    if (interactionDisabled) {
      return;
    }
    const point = readBoardPoint(event);
    if (press.kind === "edge") {
      const target = findPressTarget(point);
      if (target?.kind === "edge" && target.edge === press.edge) {
        cycleEdge(press.edge, press.origin, "edge");
      } else {
        rejectPress();
      }
      return;
    }
    if (press.left || !isPointOnIsland(board, press.island, point)) {
      const landing = findDragAim(board, press.island, point);
      if (landing?.cyclesOnRelease) {
        cycleEdge(landing.edge, press.island, "drag");
      } else {
        rejectPress();
      }
      return;
    }
    if (press.pairedEdge !== null && selectedIsland !== null) {
      cycleEdge(press.pairedEdge, selectedIsland, "islands");
      return;
    }
    changeSelection(
      selectedIsland === press.island
        ? null
        : { board, islands: [press.island] },
    );
  }

  function handlePointerCancel(event: ReactPointerEvent<HTMLDivElement>) {
    if (press?.pointerId === event.pointerId) {
      setPress(null);
    }
  }

  function handleContextMenu(event: ReactMouseEvent<HTMLDivElement>) {
    event.preventDefault();
    if (
      interactionDisabled ||
      onCycleEdgeBackward === undefined ||
      lastPointerType.current !== "mouse"
    ) {
      return;
    }
    const point = readBoardPoint(event);
    const target = findBoardTarget(board, point);
    if (target === null) {
      rejectPress();
      return;
    }
    if (target.kind === "ambiguous") {
      showCandidates(target.ascendingEdges);
      return;
    }
    if (target.kind === "edge") {
      cycleEdge(
        target.edge,
        findNearerEnd(board, target.edge, point),
        "edge",
        "backward",
      );
      return;
    }
    const pairedEdge =
      selectedIsland === null || selectedIsland === target.island
        ? null
        : findEdgeBetween(board, selectedIsland, target.island);
    if (pairedEdge !== null && selectedIsland !== null) {
      cycleEdge(pairedEdge, selectedIsland, "islands", "backward");
    }
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const direction = arrowKeyDirections[event.key];
    if (
      direction === undefined ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    ) {
      return;
    }
    event.preventDefault();
    if (event.shiftKey) {
      const edge = findBridgesEdgeToward(board, focusedIsland, direction);
      if (!interactionDisabled && edge !== null) {
        cycleEdge(edge, focusedIsland, "keyboard");
      }
      return;
    }
    const next = findIslandToward(board, focusedIsland, direction);
    if (next !== null && boardRef.current) {
      setFocusTarget(next);
      findIslandButton(boardRef.current, next)?.focus();
    }
  }

  return (
    <div
      ref={boardRef}
      role="group"
      aria-label={`${BRIDGES_DISPLAY_NAME}盤面 ${board.height}行${board.width}列`}
      className={cn(
        "relative size-full select-none [-webkit-touch-callout:none]",
        touchScrollLock === "board" && "touch-none",
      )}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onPointerLeave={() => setHover(null)}
      onLostPointerCapture={handlePointerCancel}
      onContextMenu={handleContextMenu}
      onKeyDown={handleKeyDown}
    >
      <BridgesFigure
        ref={figureRef}
        board={board}
        view={view}
        bridges={bridges}
        islandStatuses={islandStatuses}
        guide={guide}
        hoverEdge={hoverEdge}
        candidateEdges={candidateEdges}
        openLaneEdges={spotlight?.edges.filter((edge) => bridges[edge] === 0)}
        pressedEdge={pressedEdge}
        pressedIsland={pressedIsland}
        selectedIsland={selectedIsland}
        focusedIsland={keyboardFocused ? focusedIsland : null}
        blockingEdges={blockingEdges}
        change={change}
        lit={clearing || solved}
        compact={compact}
      />
      {(cues.length > 0 || spotlight !== null) && (
        <BridgesBoardCues view={view} cues={cues} spotlight={spotlight} />
      )}
      {touchScrollLock === "islands" && !interactionDisabled
        ? board.islands.map((island, index) => {
            const center = toViewPoint(view, getIslandCenter(island));
            return (
              <span
                key={`${island.row}:${island.column}`}
                aria-hidden="true"
                data-touch-scroll-lock={index}
                className="absolute -translate-x-1/2 -translate-y-1/2 touch-none rounded-full"
                style={{
                  left: `${(center.x / view.width) * 100}%`,
                  top: `${(center.y / view.height) * 100}%`,
                  width: islandScrollLockSize,
                  height: islandScrollLockSize,
                }}
              />
            );
          })
        : null}
      <ul className="sr-only">
        {board.islands.map(({ row, column, clue }, island) => (
          <li key={`${row}:${column}`}>
            <button
              type="button"
              data-island={island}
              tabIndex={island === focusedIsland ? 0 : -1}
              onFocus={() => {
                setFocusTarget(island);
                setKeyboardFocused(true);
              }}
              onBlur={() => setKeyboardFocused(false)}
            >
              {`${row + 1}行${column + 1}列の島 数字${clue} 橋${islandBridgeCounts[island]}本${islandStatusLabels[islandStatuses[island]!]}`}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
