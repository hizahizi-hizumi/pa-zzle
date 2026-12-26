import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { PLAY_LIFTED_SHADOW } from "@/components/play-part-styles";
import { TutorialCue } from "@/components/TutorialCue";
import {
  getTutorialSpotlightAreaColorStyle,
  TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE,
  TutorialSpotlight,
} from "@/components/TutorialSpotlight";
import { HAKOIRI_MUSUME_DISPLAY_NAME } from "@/games/hakoiri-musume/display-name";
import {
  getHakoiriMusumeCell,
  getHakoiriMusumeCellPosition,
  type HakoiriMusumeBoardSize,
  type HakoiriMusumeCellPosition,
  type HakoiriMusumeLayout,
  type HakoiriMusumePiece,
  type HakoiriMusumePieceKind,
  hakoiriMusumePieceShapes,
  isHakoiriMusumeRectangularKind,
  listHakoiriMusumePieceCells,
} from "@/games/hakoiri-musume/puzzle/board";
import {
  createHakoiriMusumePlacementCheck,
  type HakoiriMusumeDirection,
  type HakoiriMusumePlacementCheck,
  hakoiriMusumeStepByDirection,
} from "@/games/hakoiri-musume/puzzle/rules";
import {
  getBoxDimensions,
  getBoxExtent,
  getBoxRect,
  getExitBand,
  getPieceRect,
  type HakoiriMusumeBoxLayout,
  toBoxCellPoint,
  toBoxRect,
  toBoxStyle,
} from "@/games/hakoiri-musume/ui/board/board-geometry";
import {
  findHakoiriMusumeFlickDirection,
  findHakoiriMusumeStrokeDirection,
  type HakoiriMusumeAnchorPoint,
  type HakoiriMusumeFingerTrace,
  type HakoiriMusumeLeanAxis,
  type HakoiriMusumeTimedPoint,
  leanHakoiriMusumePieceTowardFinger,
  startHakoiriMusumeFingerTrace,
  traceHakoiriMusumeFinger,
} from "@/games/hakoiri-musume/ui/board/finger-trace";
import {
  type DaughterExit,
  playDaughterExit,
} from "@/games/hakoiri-musume/ui/board/HakoiriMusumeBoard/play-daughter-exit";
import {
  EXIT_FLOOR_OVERHANG_PX,
  HakoiriMusumeBox,
} from "@/games/hakoiri-musume/ui/board/HakoiriMusumeBox";
import {
  getHakoiriMusumeTargetMark,
  HakoiriMusumePieceFace,
} from "@/games/hakoiri-musume/ui/board/HakoiriMusumePieceFace";
import type {
  HakoiriMusumePieceCue,
  HakoiriMusumeTargetCue,
} from "@/games/hakoiri-musume/ui/board/piece-cue";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

type HakoiriMusumeBoardProps = {
  layout: HakoiriMusumeLayout;
  pieces: readonly HakoiriMusumePiece[];
  /** クリアしてから演出を終えるまで `true`。 */
  clearing: boolean;
  interactionDisabled: boolean;
  /** なぞりの1回の指の動きで駒が続けて移ったときは、その向きをまとめて渡す。矢印キーと弾いた手では1つ。 */
  onMovePiece: (
    pieceIndex: number,
    directions: readonly HakoiriMusumeDirection[],
  ) => void;
  onClearAnimationComplete: () => void;
  /** チュートリアルで駒に重ねる印と合図。本番では渡さない。 */
  cues?: readonly HakoiriMusumePieceCue[];
  /** チュートリアルで、動かす駒の着く所に付ける印。本番では渡さない。 */
  targetCue?: HakoiriMusumeTargetCue | null;
  /** チュートリアルで、箱の中を薄める間も元の色で見せる駒の番号。空なら薄めない。本番では渡さない。 */
  spotlitPieceIndices?: readonly number[];
  /** チュートリアルで手を引く間につかめる駒。外れた駒は持ち上げず、つかんでいる駒が外れたら、その場でマスへ収める。渡さなければどれもつかめる。 */
  grabbablePieceIndices?: readonly number[];
  /** 指かマウスで駒をつかんだときに呼ぶ。チュートリアルだけが渡す。 */
  onGrabPiece?: (pointerId: number) => void;
  /**
   * 駒をなぞった向きがふさがれていて、駒が動けなかったときに呼ぶ。指が隣のマスへ移ったときと、そこまで行かずに離したときの、
   * どちらでも呼ぶ。チュートリアルだけが渡す。
   */
  onPushBlocked?: (
    pieceIndex: number,
    direction: HakoiriMusumeDirection,
  ) => void;
  /**
   * 渡すと、指でページを送れなくする所を、盤面の全体から、この番号の駒の上だけに狭める。ほかの駒の上では、縦になぞるとページが送られ、
   * 横になぞると駒が動く。遊び方の例は、送る画面の中に並ぶので渡す。
   */
  touchLockPieceIndices?: readonly number[];
  /** 駒をつかんで持ち上げている間だけ `true` を知らせる。遊び方の例が、盤面に重ねた手がかりを隠すのに使う。 */
  onHoldingChange?: (holding: boolean) => void;
  /** 駒が隣へ移る動きの長さ。遊び方のゴールの再生は、指がなぞる速さで見せるために渡す。 */
  stepDurationMs?: number;
};

/** `startPieces` は押したときの盤面。 */
type PieceDrag = {
  pointerId: number;
  pieceIndex: number;
  startPieces: readonly HakoiriMusumePiece[];
  kind: HakoiriMusumePieceKind;
  canPlace: HakoiriMusumePlacementCheck;
  origin: HakoiriMusumeCellPosition;
  downPoint: HakoiriMusumeAnchorPoint;
  trace: HakoiriMusumeFingerTrace;
  /** 押した時刻の、駒の左上に置き直した指の位置。 */
  down: HakoiriMusumeTimedPoint;
  /** 最近読んだ指の位置（駒の左上に置き直した点）を古い順に。弾いた手の速さを測る。 */
  recentPath: HakoiriMusumeTimedPoint[];
  surfaceRect: DOMRect;
};

/** 押したときから盤面の位置か大きさがこれ以上変わったら、指の位置をマスへ読み替えられないので、なぞりをやめる（px）。 */
const SURFACE_SHIFT_TOLERANCE_PX = 1;

function hasSurfaceShifted(start: DOMRect, now: DOMRect): boolean {
  return (
    Math.abs(start.left - now.left) > SURFACE_SHIFT_TOLERANCE_PX ||
    Math.abs(start.top - now.top) > SURFACE_SHIFT_TOLERANCE_PX ||
    Math.abs(start.width - now.width) > SURFACE_SHIFT_TOLERANCE_PX ||
    Math.abs(start.height - now.height) > SURFACE_SHIFT_TOLERANCE_PX
  );
}

/**
 * つかんでいる駒。`anchor` は指の位置を駒の左上に置き直した点、`tracedPiece` はなぞりで駒が着いたとみなすマス。
 * 盤面の駒が `tracedPiece` にあるときだけ、駒を指へ寄せて見せる。`leanAxis` は今寄せている向き。
 */
type HeldPiece = {
  pieceIndex: number;
  anchor: HakoiriMusumeAnchorPoint;
  tracedPiece: HakoiriMusumeCellPosition;
  canPlace: HakoiriMusumePlacementCheck;
  leanAxis: HakoiriMusumeLeanAxis | null;
};

/** 寄せる向きが替わったときに、前の向きの寄せから新しい向きの寄せへ移す長さ。1マスを移る動きより少し長く、跳んで見えない長さ。 */
const LEAN_AXIS_SWITCH_MS = 80;

/** 1マスの幅（箱の外形の幅に対する cqw）。 */
function getCellCqw(layout: HakoiriMusumeBoxLayout): number {
  return 100 / getBoxExtent(layout).width;
}

/** 弾いた手の速さを測るのに残す、指の位置の数。 */
const FLICK_PATH_LENGTH = 16;

/**
 * 持ち上げて大きく見せるときの、大きくする中心（`transform-origin`）。箱の壁に接した辺を動かさずに大きくして、
 * 持ち上げた駒が箱の縁へはみ出さないようにする。
 */
function getLiftOrigin(
  size: HakoiriMusumeBoardSize,
  { row, column }: HakoiriMusumeCellPosition,
  kind: HakoiriMusumePieceKind,
): string {
  const { columns, rows } = hakoiriMusumePieceShapes[kind];
  function toPercent(offset: number, room: number) {
    return room === 0 ? 50 : (offset / room) * 100;
  }
  return `${toPercent(column, size.columns - columns)}% ${toPercent(row, size.rows - rows)}%`;
}

/**
 * 指を離した駒がマスへ収まる動きの長さ。行き過ぎて少し戻る。目標の駒（娘）は重い駒として、遅く収める。
 */
const PIECE_SETTLE_MS = { target: 240, other: 170 } as const;

/** 収まるときに行き過ぎる距離（マス幅に対する割合）。数 px で戻る。 */
const PIECE_SETTLE_OVERSHOOT = 0.035;

function toTranslate(
  { row, column }: HakoiriMusumeAnchorPoint,
  cellCqw: number,
): string {
  return `${column * cellCqw}cqw ${row * cellCqw}cqw`;
}

/**
 * 駒が隣のマスへ移る動きの長さ。指が隣のマスへ入ってから駒が着くまでを 0.1 秒ほどに収めて、速くなぞっても駒が指に遅れて
 * 見えないようにし、マスを飛び移ったようには見えない長さを残す。
 */
const PIECE_STEP_MS = 60;

const hakoiriMusumePieceLabels = {
  square: "大駒",
  vertical: "縦長",
  horizontal: "横長",
  small: "小駒",
  "bend-up-right": "L字",
  "bend-up-left": "L字",
  "bend-down-right": "L字",
  "bend-down-left": "L字",
} as const satisfies Record<HakoiriMusumePieceKind, string>;

/** 目標の駒は字（娘・姉・妹）で呼ぶ。 */
function getPieceLabel(piece: HakoiriMusumePiece, targetCount: number) {
  return piece.target === null
    ? hakoiriMusumePieceLabels[piece.kind]
    : getHakoiriMusumeTargetMark(piece.target, targetCount);
}

/**
 * 抜け切るまでに動かす距離（駒の見た目の、抜ける向きの長さに対する %）。駒の後ろの端が、出口の外の端を少し越えるまで。
 * 長方形の駒の見た目は隙間の分だけ短いので、その分を見込む。
 */
function getExitTravelPercent(
  layout: HakoiriMusumeBoxLayout,
  kind: HakoiriMusumePieceKind,
  vertical: boolean,
) {
  const { rim, passage, pieceGap } = getBoxDimensions(layout);
  const shape = hakoiriMusumePieceShapes[kind];
  const length = vertical ? shape.rows : shape.columns;
  const shown = isHakoiriMusumeRectangularKind(kind)
    ? length - pieceGap * 2
    : length;
  return Math.ceil(((length + rim + passage) / shown) * 100) + 1;
}

const directionByArrowKey: Readonly<Record<string, HakoiriMusumeDirection>> = {
  ArrowUp: "up",
  ArrowRight: "right",
  ArrowDown: "down",
  ArrowLeft: "left",
};

function findDirection(
  from: HakoiriMusumeCellPosition,
  to: HakoiriMusumeCellPosition,
): HakoiriMusumeDirection {
  if (to.row < from.row) return "up";
  if (to.row > from.row) return "down";
  return to.column < from.column ? "left" : "right";
}

function isSamePosition(
  left: HakoiriMusumeCellPosition,
  right: HakoiriMusumeCellPosition,
): boolean {
  return left.row === right.row && left.column === right.column;
}

/** 箱の中のマス `point` を占めている駒の番号。空いたマス・壁・箱の外なら `null`。L字の駒は占めるマスでだけつかむ。 */
function findPieceAt(
  size: HakoiriMusumeBoardSize,
  pieces: readonly HakoiriMusumePiece[],
  point: HakoiriMusumeAnchorPoint,
): number | null {
  const row = Math.floor(point.row);
  const column = Math.floor(point.column);
  const index = pieces.findIndex((piece) =>
    listHakoiriMusumePieceCells(size, piece).some((cell) => {
      const position = getHakoiriMusumeCellPosition(size, cell);
      return position.row === row && position.column === column;
    }),
  );
  return index === -1 ? null : index;
}

/**
 * 盤面が、なぞりで動かした駒のほかは押したときのままで、なぞっている駒がなぞりの追った位置にあるか。
 * 待った・盤面を戻すなど、なぞり以外で盤面が変わっていれば `false`。
 */
function isBoardFollowingDrag(
  size: HakoiriMusumeBoardSize,
  pieces: readonly HakoiriMusumePiece[],
  drag: PieceDrag,
): boolean {
  const { row, column } = drag.trace.piece;
  return pieces.every((piece, index) =>
    index === drag.pieceIndex
      ? piece.cell === getHakoiriMusumeCell(size, { row, column })
      : piece.cell === drag.startPieces[index]!.cell,
  );
}

/**
 * 盤面は Pointer Events だけで受け、ページのスクロールや長押しのメニューに指を奪わせない。
 * 駒のボタンはキーボードと支援技術から動かす受け口で、矢印キーでその駒を1マス動かす。
 */
export function HakoiriMusumeBoard({
  layout,
  pieces,
  clearing,
  interactionDisabled,
  onMovePiece,
  onClearAnimationComplete,
  cues = [],
  targetCue = null,
  spotlitPieceIndices = [],
  grabbablePieceIndices,
  onGrabPiece,
  onPushBlocked,
  touchLockPieceIndices,
  onHoldingChange,
  stepDurationMs = PIECE_STEP_MS,
}: HakoiriMusumeBoardProps) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<PieceDrag | null>(null);
  /** 寄せる向きが替わったときに、前の向きの寄せから移している動き。 */
  const leanEaseRef = useRef<Animation | null>(null);
  /**
   * 弾いて1マス動かした駒と、動かした先のマスから見た、弾く前に見せていた位置のずれ。弾いた手でクリアしたときに、娘をその位置から
   * 出口の前へ収めるのに使う。次に駒を押すまで残す。
   */
  const flickedLeanRef = useRef<{
    pieceIndex: number;
    lean: HakoiriMusumeAnchorPoint;
  } | null>(null);
  const [held, setHeld] = useState<HeldPiece | null>(null);
  // 1回の描画のあいだに続けて届く指の動きも、直前の動きで決めた寄せを引き継げるよう、描画を待たずに読める写しを持つ。
  const heldRef = useRef<HeldPiece | null>(null);

  function changeHeld(next: HeldPiece | null) {
    heldRef.current = next;
    setHeld(next);
  }
  const cellCqw = getCellCqw(layout);
  const dimensions = getBoxDimensions(layout);
  const pieceCornerRadius = `${dimensions.pieceCornerRadius * cellCqw}cqw`;
  const targetCount = layout.goals.length;
  // 出口が動かす先のマスのように浮いて見えないよう、箱の中と一緒に、出口の床と両側の縁も薄める。
  const { rim, passage, pixel } = dimensions;
  const dimmedRects = [
    getBoxRect(layout, { row: 0, column: 0 }, layout),
    ...layout.goals.map((goal) =>
      toBoxRect(
        layout,
        getExitBand(layout, goal, {
          // 箱の中と継ぎ目なくつなげる。
          inward: pixel,
          outward: rim + passage + EXIT_FLOOR_OVERHANG_PX * pixel,
          sideways: rim,
        }),
      ),
    ),
  ];

  // なぞりの途中で盤面がなぞり以外の操作で変わったら、押したときの盤面で作った置き場所の判定が使えないので、なぞりをやめる。
  // 指を離した知らせはなぞりが無ければ何もしないので、持ち上げた駒もここで下ろす。
  const dropDisplacedPiece = useEffectEvent(() => {
    const drag = dragRef.current;
    if (drag && !isBoardFollowingDrag(layout, pieces, drag)) {
      dragRef.current = null;
      changeHeld(null);
    }
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: 盤面が変わったときだけ確かめる
  useLayoutEffect(() => {
    dropDisplacedPiece();
  }, [layout, pieces]);

  // なぞりの途中でメニューやダイアログが開いてフォーカスが盤面の外へ移ったら、なぞりをやめる。盤面を含むダイアログへ移るのは、押した
  // ボタンが消えるなどで行き場を失ったフォーカスをダイアログが引き取っただけで、別の画面は開いていないので続ける。
  const dragging = held !== null;
  useEffect(() => {
    if (!dragging) {
      return;
    }
    function handleFocusIn(event: FocusEvent) {
      if (
        event.target instanceof Node &&
        !surfaceRef.current?.contains(event.target) &&
        !event.target.contains(surfaceRef.current)
      ) {
        dragRef.current = null;
        heldRef.current = null;
        setHeld(null);
      }
    }
    document.addEventListener("focusin", handleFocusIn);
    return () => document.removeEventListener("focusin", handleFocusIn);
  }, [dragging]);

  const notifyHolding = useEffectEvent((holding: boolean) => {
    onHoldingChange?.(holding);
  });

  // 持ち上げた姿を描く前に知らせ、重ねた物が1コマ残らないようにする。
  useLayoutEffect(() => {
    notifyHolding(dragging);
  }, [dragging]);

  // クリアしたときにつかんでいた目標の駒は、指へ寄せて見せていた所から収めるので、そのときの寄せを読んでなぞりを終える。
  const startDaughterExit = useEffectEvent(() => {
    const surface = surfaceRef.current;
    function find(selector: string) {
      return surface?.querySelector<HTMLElement>(selector) ?? null;
    }
    const heldAtClear = held;
    const flicked = flickedLeanRef.current;
    dragRef.current = null;
    flickedLeanRef.current = null;
    changeHeld(null);
    function findHeldLean(pieceIndex: number): string | null {
      if (heldAtClear?.pieceIndex === pieceIndex) {
        return toTranslate(findLean(heldAtClear), cellCqw);
      }
      if (flicked?.pieceIndex === pieceIndex) {
        return toTranslate(flicked.lean, cellCqw);
      }
      return null;
    }
    const exits = layout.goals.flatMap((goal, target): DaughterExit[] => {
      const pieceIndex = pieces.findIndex((piece) => piece.target === target);
      if (pieceIndex === -1) {
        return [];
      }
      const vertical = goal.exitSide === "top" || goal.exitSide === "bottom";
      return [
        {
          element: find(`[data-piece-index="${pieceIndex}"]`),
          exitLight: find(`[data-box-exit-light="${target}"]`),
          side: goal.exitSide,
          travelPercent: getExitTravelPercent(
            layout,
            pieces[pieceIndex]!.kind,
            vertical,
          ),
          heldLean: findHeldLean(pieceIndex),
        },
      ];
    });
    return playDaughterExit(
      find("[data-box]"),
      exits,
      onClearAnimationComplete,
    );
  });

  // 盤面にクリアした姿を描く前に演出を始め、クリアの音と同じ時刻から刻む。
  useLayoutEffect(() => {
    if (!clearing) {
      return;
    }
    return startDaughterExit();
  }, [clearing]);

  function isGrabbable(pieceIndex: number): boolean {
    return grabbablePieceIndices?.includes(pieceIndex) ?? true;
  }

  const releaseUngrabbablePiece = useEffectEvent(() => {
    const drag = dragRef.current;
    if (drag && !isGrabbable(drag.pieceIndex)) {
      dragRef.current = null;
      releaseHeld();
    }
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: つかめる駒が替わったときだけ確かめる
  useLayoutEffect(() => {
    releaseUngrabbablePiece();
  }, [grabbablePieceIndices?.join()]);

  function toPoint(
    event: ReactPointerEvent<HTMLElement>,
  ): HakoiriMusumeAnchorPoint {
    const rect = event.currentTarget.getBoundingClientRect();
    return toBoxCellPoint(
      layout,
      (event.clientX - rect.left) / rect.width,
      (event.clientY - rect.top) / rect.height,
    );
  }

  // 盤面の最初の指だけを受ける。盤面の外に別の指が触れていても（その指が primary でも）、盤面に触れた指でなぞれる。
  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    const isMainButton = event.pointerType !== "mouse" || event.button === 0;
    if (interactionDisabled || !isMainButton || dragRef.current) {
      return;
    }
    const point = toPoint(event);
    const pieceIndex = findPieceAt(layout, pieces, point);
    if (pieceIndex === null || !isGrabbable(pieceIndex)) {
      return;
    }
    // 押した駒のボタンへ focus を移さず、マウスの選択やドラッグも始めない。
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const piece = pieces[pieceIndex]!;
    const origin = getHakoiriMusumeCellPosition(layout, piece.cell);
    const canPlace = createHakoiriMusumePlacementCheck(
      layout,
      { pieces },
      pieceIndex,
    );
    flickedLeanRef.current = null;
    dragRef.current = {
      pointerId: event.pointerId,
      pieceIndex,
      startPieces: pieces,
      kind: piece.kind,
      canPlace,
      origin,
      downPoint: point,
      trace: startHakoiriMusumeFingerTrace(origin),
      down: { ...origin, timeMs: event.timeStamp },
      recentPath: [],
      surfaceRect: event.currentTarget.getBoundingClientRect(),
    };
    changeHeld({
      pieceIndex,
      anchor: origin,
      tracedPiece: origin,
      canPlace,
      leanAxis: null,
    });
    onGrabPiece?.(event.pointerId);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (drag === null || drag.pointerId !== event.pointerId) {
      return;
    }
    followFinger(drag, event);
  }

  /**
   * なぞっている駒を、`event` の指の位置までたどらせる。盤面が動いていたら、なぞりをやめて `null` を返す。
   * たどった後のなぞりを返す。
   */
  function followFinger(
    drag: PieceDrag,
    event: ReactPointerEvent<HTMLDivElement>,
  ): PieceDrag | null {
    // なぞりの途中で画面の回転やバーの出入りで盤面が動いたら、指の位置を同じマスへ読み替えられないので、なぞりをやめる。
    if (
      hasSurfaceShifted(
        drag.surfaceRect,
        event.currentTarget.getBoundingClientRect(),
      )
    ) {
      endDrag();
      return null;
    }
    const point = toPoint(event);
    const anchor = {
      row: drag.origin.row + point.row - drag.downPoint.row,
      column: drag.origin.column + point.column - drag.downPoint.column,
    };
    const { trace, steps } = traceHakoiriMusumeFinger(
      layout,
      drag.kind,
      drag.trace,
      anchor,
      drag.canPlace,
    );
    const followed = {
      ...drag,
      trace,
      recentPath: [
        ...drag.recentPath.slice(1 - FLICK_PATH_LENGTH),
        { ...anchor, timeMs: event.timeStamp },
      ],
    };
    dragRef.current = followed;
    const current = heldRef.current;
    const previous = current?.pieceIndex === drag.pieceIndex ? current : null;
    const { lean, axis } = leanHakoiriMusumePieceTowardFinger(
      trace.piece,
      anchor,
      drag.canPlace,
      previous?.leanAxis ?? null,
    );
    if (previous) {
      easeLeanSwitch(drag, previous, trace.piece, lean, axis);
    }
    if (previous) {
      changeHeld({
        ...previous,
        anchor,
        tracedPiece: trace.piece,
        leanAxis: axis,
      });
    }
    const fingerMoved =
      trace.finger.row !== drag.trace.finger.row ||
      trace.finger.column !== drag.trace.finger.column;
    if (
      onPushBlocked &&
      fingerMoved &&
      steps.length === 0 &&
      (trace.finger.row !== trace.piece.row ||
        trace.finger.column !== trace.piece.column)
    ) {
      onPushBlocked(drag.pieceIndex, findDirection(trace.piece, trace.finger));
    }
    if (steps.length > 0) {
      const directions = steps.map((step, index) =>
        findDirection(steps[index - 1] ?? drag.trace.piece, step),
      );
      onMovePiece(drag.pieceIndex, directions);
    }
    return followed;
  }

  /**
   * 寄せる向きが替わったときに、前の向きの寄せを1フレームで消さず、新しい向きの寄せへ短く移す。移している途中に駒が隣のマスへ
   * 移ったときも、見えている位置から移し直す。移す間に指が動いた分は、移し終えたときに追いつく。
   */
  function easeLeanSwitch(
    drag: PieceDrag,
    previous: HeldPiece,
    piece: HakoiriMusumeCellPosition,
    lean: HakoiriMusumeAnchorPoint,
    axis: HakoiriMusumeLeanAxis | null,
  ) {
    const running = leanEaseRef.current?.playState === "running";
    const axisChanged =
      previous.leanAxis !== null && previous.leanAxis !== axis;
    const cellMoved = !isSamePosition(previous.tracedPiece, piece);
    if (!axisChanged && !(running && cellMoved)) {
      return;
    }
    const element = surfaceRef.current?.querySelector<HTMLElement>(
      `[data-piece-index="${drag.pieceIndex}"]`,
    );
    if (!element?.animate || prefersReducedMotion()) {
      return;
    }
    // 今見えている位置（移している途中ならその途中の位置）を、今のマスから見たずれに置き直して、そこから移す。
    const cellPx = drag.surfaceRect.width / getBoxExtent(layout).width;
    const shift = {
      row: previous.tracedPiece.row - piece.row,
      column: previous.tracedPiece.column - piece.column,
    };
    let from: string;
    if (running) {
      const [x = 0, y = 0] = getComputedStyle(element)
        .translate.split(" ")
        .map((value) => Number.parseFloat(value) || 0);
      from = `${x + shift.column * cellPx}px ${y + shift.row * cellPx}px`;
      leanEaseRef.current?.cancel();
    } else {
      const previousLean = findLean(previous);
      from = toTranslate(
        {
          row: previousLean.row + shift.row,
          column: previousLean.column + shift.column,
        },
        cellCqw,
      );
    }
    leanEaseRef.current = element.animate(
      [{ translate: from }, { translate: toTranslate(lean, cellCqw) }],
      { duration: LEAN_AXIS_SWITCH_MS, easing: MOTION_EASING.standard },
    );
  }

  /** 駒を寄せずにやめる。 */
  function endDrag() {
    dragRef.current = null;
    changeHeld(null);
  }

  /** 寄せて見せていた所からマスへ収める。行き過ぎて少し戻る。 */
  function settlePiece(pieceIndex: number, lean: HakoiriMusumeAnchorPoint) {
    const element = surfaceRef.current?.querySelector<HTMLElement>(
      `[data-piece-index="${pieceIndex}"]`,
    );
    if (
      !element?.animate ||
      prefersReducedMotion() ||
      (lean.row === 0 && lean.column === 0)
    ) {
      return;
    }
    const overshoot = {
      row: -Math.sign(lean.row) * PIECE_SETTLE_OVERSHOOT,
      column: -Math.sign(lean.column) * PIECE_SETTLE_OVERSHOOT,
    };
    element.animate(
      [
        { translate: toTranslate(lean, cellCqw) },
        { translate: toTranslate(overshoot, cellCqw), offset: 0.6 },
        { translate: toTranslate({ row: 0, column: 0 }, cellCqw) },
      ],
      {
        duration:
          pieces[pieceIndex]?.target === null
            ? PIECE_SETTLE_MS.other
            : PIECE_SETTLE_MS.target,
        easing: MOTION_EASING.enter,
      },
    );
  }

  /**
   * 弾いて1マス動かした駒を、寄せて見せていた所から隣のマスへ移す。マスを移る動き（`left`・`top`）と同じ長さと緩急で寄せを
   * 0 へ戻し、寄せていた所から隣のマスまでをひと続きに見せる。
   */
  function slideFromLean(pieceIndex: number, lean: HakoiriMusumeAnchorPoint) {
    const element = surfaceRef.current?.querySelector<HTMLElement>(
      `[data-piece-index="${pieceIndex}"]`,
    );
    if (!element?.animate || prefersReducedMotion()) {
      return;
    }
    element.animate(
      [
        { translate: toTranslate(lean, cellCqw) },
        { translate: toTranslate({ row: 0, column: 0 }, cellCqw) },
      ],
      { duration: PIECE_STEP_MS, easing: MOTION_EASING.enter },
    );
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (drag?.pointerId !== event.pointerId) {
      return;
    }
    const released = followFinger(drag, event);
    if (released === null) {
      return;
    }
    dragRef.current = null;
    // 離した位置までたどってから、駒を動かさずに離したなら、弾いた手かを見る。
    const unmoved =
      released.trace.piece.row === released.origin.row &&
      released.trace.piece.column === released.origin.column;
    const flick = unmoved
      ? findHakoiriMusumeFlickDirection(released.down, released.recentPath)
      : null;
    const flickStep = flick && hakoiriMusumeStepByDirection[flick];
    if (
      flick &&
      flickStep &&
      released.canPlace({
        row: released.origin.row + flickStep.row,
        column: released.origin.column + flickStep.column,
      })
    ) {
      const releasedHeld = heldRef.current;
      const lean = releasedHeld
        ? findLean(releasedHeld)
        : { row: 0, column: 0 };
      if (releasedHeld) {
        slideFromLean(releasedHeld.pieceIndex, lean);
      }
      flickedLeanRef.current = {
        pieceIndex: released.pieceIndex,
        lean: {
          row: lean.row - flickStep.row,
          column: lean.column - flickStep.column,
        },
      };
      changeHeld(null);
      onMovePiece(released.pieceIndex, [flick]);
      return;
    }
    releaseHeld();
    notifyShortPushBlocked(released);
  }

  /** 指が隣のマスへ移る前に離した短いなぞりも、向きの分かる長さがあり、その向きがふさがれていれば知らせる。 */
  function notifyShortPushBlocked({
    trace,
    origin,
    canPlace,
    pieceIndex,
  }: PieceDrag) {
    if (
      !onPushBlocked ||
      !isSamePosition(trace.piece, origin) ||
      !isSamePosition(trace.finger, origin)
    ) {
      return;
    }
    const direction = findHakoiriMusumeStrokeDirection(origin, trace.point);
    if (!direction) {
      return;
    }
    const step = hakoiriMusumeStepByDirection[direction];
    if (
      !canPlace({
        row: origin.row + step.row,
        column: origin.column + step.column,
      })
    ) {
      onPushBlocked(pieceIndex, direction);
    }
  }

  /** 離した位置は読めないので、駒を今のマスへ収める。 */
  function handlePointerCancel(event: ReactPointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId !== event.pointerId) {
      return;
    }
    dragRef.current = null;
    releaseHeld();
  }

  function releaseHeld() {
    const releasedHeld = heldRef.current;
    if (releasedHeld) {
      settlePiece(releasedHeld.pieceIndex, findLean(releasedHeld));
    }
    changeHeld(null);
  }

  /** 盤面の駒がなぞりの着いたマスに無ければ寄せない。 */
  function findLean(current: HeldPiece): HakoiriMusumeAnchorPoint {
    const piece = pieces[current.pieceIndex];
    const position = piece && getHakoiriMusumeCellPosition(layout, piece.cell);
    if (!position || !isSamePosition(position, current.tracedPiece)) {
      return { row: 0, column: 0 };
    }
    return leanHakoiriMusumePieceTowardFinger(
      position,
      current.anchor,
      current.canPlace,
      current.leanAxis,
    ).lean;
  }

  const shownHeld = interactionDisabled ? null : held;
  const heldLean = shownHeld ? findLean(shownHeld) : null;
  const scrollsOverPieces =
    touchLockPieceIndices !== undefined && !interactionDisabled;

  function handlePieceKeyDown(
    event: ReactKeyboardEvent<HTMLButtonElement>,
    pieceIndex: number,
  ) {
    const direction = directionByArrowKey[event.key];
    if (
      interactionDisabled ||
      direction === undefined ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }
    event.preventDefault();
    onMovePiece(pieceIndex, [direction]);
  }

  return (
    <div
      ref={surfaceRef}
      role="group"
      aria-label={`${HAKOIRI_MUSUME_DISPLAY_NAME}盤面`}
      className={cn(
        "size-full select-none [-webkit-touch-callout:none]",
        touchLockPieceIndices === undefined && "touch-none",
        shownHeld && "cursor-grabbing",
      )}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onLostPointerCapture={handlePointerCancel}
      onContextMenu={(event) => event.preventDefault()}
    >
      <HakoiriMusumeBox layout={layout} clearing={clearing}>
        {spotlitPieceIndices.length > 0 &&
          dimmedRects.map((rect) => (
            <span
              key={`${rect.left},${rect.top}`}
              aria-hidden="true"
              {...{ [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" }}
              className="pointer-events-none absolute"
              style={{
                ...toBoxStyle(rect),
                ...getTutorialSpotlightAreaColorStyle("var(--play-recess)"),
              }}
            />
          ))}
        {targetCue && (
          <span
            aria-hidden="true"
            data-target-cue={targetCue.cell}
            className="pointer-events-none absolute"
            style={{
              ...toBoxStyle(
                getPieceRect(
                  layout,
                  getHakoiriMusumeCellPosition(layout, targetCue.cell),
                  hakoiriMusumePieceShapes.small,
                ),
              ),
              borderRadius: pieceCornerRadius,
            }}
          >
            <TutorialSpotlight active className="inset-0 rounded-[inherit]" />
            <TutorialCue kind="mark" recallId={targetCue.recallId} />
          </span>
        )}
        {pieces.map((piece, pieceIndex) => {
          const position = getHakoiriMusumeCellPosition(layout, piece.cell);
          const outlined = !isHakoiriMusumeRectangularKind(piece.kind);
          const cue = cues.find(
            (candidate) => candidate.pieceIndex === pieceIndex,
          );
          const lifted = shownHeld?.pieceIndex === pieceIndex;
          const touchLocked =
            touchLockPieceIndices?.includes(pieceIndex) ?? false;
          // クリアした目標の駒は、寄せを収める演出で動かすので、移る動きを重ねない。
          const exiting = clearing && piece.target !== null;
          return (
            <button
              // biome-ignore lint/suspicious/noArrayIndexKey: 駒の番号は問題の駒の順のまま変わらず、動いた駒を同じ要素のまま滑らせる
              key={pieceIndex}
              type="button"
              data-piece-index={pieceIndex}
              aria-label={`${getPieceLabel(piece, targetCount)} ${position.row + 1}行${position.column + 1}列`}
              disabled={interactionDisabled}
              data-lifted={lifted || undefined}
              className={cn(
                "absolute cursor-grab ease-enter motion-reduce:transition-none focus-visible:z-10 focus-visible:shadow-[0_0_0_2px_var(--play-touch)] focus-visible:outline-3 focus-visible:outline-ring focus-visible:outline-offset-2 disabled:cursor-default pointer-fine:hover:brightness-[1.08]",
                // L字のボタンはへこみまで覆う四角なので、へこみに入った駒を上に重ね、指が止める駒に当たるようにする。
                scrollsOverPieces &&
                  (touchLocked ? "z-1 touch-none" : "touch-pan-y"),
                lifted && "z-10 cursor-grabbing",
              )}
              style={{
                ...toBoxStyle(
                  getPieceRect(
                    layout,
                    position,
                    hakoiriMusumePieceShapes[piece.kind],
                  ),
                ),
                borderRadius: outlined ? 0 : pieceCornerRadius,
                translate:
                  lifted && heldLean
                    ? toTranslate(heldLean, cellCqw)
                    : undefined,
                // つかんでいる間は、指へ寄せる見せ方とマスを移る動きが重なって戻って見えないよう、位置を動かさずに置く。
                transitionProperty: exiting || lifted ? "none" : "left, top",
                transitionDuration: `${stepDurationMs}ms`,
              }}
              onKeyDown={(event) => handlePieceKeyDown(event, pieceIndex)}
            >
              {scrollsOverPieces && touchLocked ? (
                // 小さい駒の面は指で押す大きさに足りないので、駒どうしの間も含めたマスの全体で止める。
                <span
                  aria-hidden="true"
                  data-touch-scroll-lock={pieceIndex}
                  className="absolute touch-none"
                  style={{ inset: `${-dimensions.pieceGap * cellCqw}cqw` }}
                />
              ) : null}
              <span
                className={cn(
                  "relative block size-full rounded-[inherit] transition-[scale,filter] ease-enter motion-reduce:transition-none",
                  lifted && "scale-[1.04] motion-reduce:scale-100",
                )}
                style={{
                  transformOrigin: getLiftOrigin(layout, position, piece.kind),
                  filter: lifted ? PLAY_LIFTED_SHADOW : undefined,
                  transitionDuration: `${stepDurationMs}ms`,
                }}
              >
                <HakoiriMusumePieceFace
                  kind={piece.kind}
                  target={piece.target}
                  layout={layout}
                />
                <TutorialSpotlight
                  active={spotlitPieceIndices.includes(pieceIndex)}
                  className="inset-0 rounded-[inherit]"
                />
              </span>
              {cue?.kind === "pointer" && (
                // どの駒にも縁の線があるので、印の枠を太くして見分けさせる。
                <span className="contents rounded-[inherit] [--border-width-strong:4px]">
                  <TutorialCue
                    kind="pointer"
                    placement="center"
                    swipe={cue.swipe}
                    outlined={cue.outlined}
                    recallId={cue.recallId}
                  />
                </span>
              )}
              {cue?.kind === "acknowledgement" && (
                <TutorialCue kind="acknowledgement" id={cue.id} />
              )}
            </button>
          );
        })}
      </HakoiriMusumeBox>
    </div>
  );
}
