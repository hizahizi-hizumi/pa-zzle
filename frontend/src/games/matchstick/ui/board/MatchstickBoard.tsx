import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { playFigureProportions } from "@/components/play-figure-proportions";
import { PLAY_LIFTED_SHADOW } from "@/components/play-part-styles";
import { findArrowKeyDirection } from "@/games/arrow-key-direction";
import { MATCHSTICK_DISPLAY_NAME } from "@/games/matchstick/display-name";
import type { MatchstickRefusal } from "@/games/matchstick/play/use-matchstick-play";
import {
  getMatchstickPlaceKey,
  hasMatchstickAt,
  isSameMatchstickPlace,
  listPlacedMatchsticks,
  type MatchstickBoard as MatchstickBoardCells,
  type MatchstickPlace,
} from "@/games/matchstick/puzzle/board";
import {
  liftMatchstick,
  type MatchstickPuzzle,
} from "@/games/matchstick/puzzle/moves";
import {
  type BoardFrame,
  getBoardFrame,
  getCellBox,
  getPlacePose,
  listEmptyDigitCorners,
  type MatchstickScene,
  STICK_LENGTH,
  type StickPose,
} from "@/games/matchstick/ui/board/board-geometry";
import { findNextTargetIndex } from "@/games/matchstick/ui/board/keyboard-input";
import { Matchstick } from "@/games/matchstick/ui/board/MatchstickBoard/Matchstick";
import { MatchstickFlame } from "@/games/matchstick/ui/board/MatchstickBoard/MatchstickFlame";
import {
  type MatchstickMark,
  MatchstickPlaceMark,
} from "@/games/matchstick/ui/board/MatchstickBoard/MatchstickPlaceMark";
import { MatchstickRecesses } from "@/games/matchstick/ui/board/MatchstickBoard/MatchstickRecesses";
import { getMatchstickTargetLabel } from "@/games/matchstick/ui/board/place-label";
import { listKeyboardTargets } from "@/games/matchstick/ui/board/press-target";
import { useMatchstickPointerInput } from "@/games/matchstick/ui/board/use-matchstick-pointer-input";
import { useReleaseOnEscape } from "@/games/matchstick/ui/board/use-release-on-escape";
import { useStickMotion } from "@/games/matchstick/ui/board/use-stick-motion";
import { cn } from "@/lib/utils";

type MatchstickBoardProps = {
  puzzle: MatchstickPuzzle;
  board: MatchstickBoardCells;
  /** 持ち上げている棒。`board` には、元の場所にあるものとして入っている。 */
  liftedStick: MatchstickPlace | null;
  interactionDisabled: boolean;
  /** 最後に、決められた本数を超えて持とうとした棒。 */
  refusal?: MatchstickRefusal | null;
  /** 棒か置き場所に重ねる物。キーは `getMatchstickPlaceKey`。押しを通す物にする。 */
  placeOverlays?: ReadonlyMap<string, ReactNode>;
  /** 場所の印。キーは `getMatchstickPlaceKey`。棒より下に描く。 */
  placeMarks?: ReadonlyMap<string, MatchstickMark>;
  /** 字を囲む四角に重ねる物。キーは字の番号。押しを通す物にする。 */
  cellOverlays?: ReadonlyMap<number, ReactNode>;
  /** 渡すと、この棒と場所の周りのほかでは、指を縦に動かして画面を送れるようにする。渡さなければ、盤の全体で送らない。 */
  touchLockPlaces?: readonly MatchstickPlace[];
  /** 渡すと、この棒のほかは引っ張れない。押したことは `onLiftStick` で知らせる。 */
  onlyDraggableStick?: MatchstickPlace | null;
  onLiftStick: (stick: MatchstickPlace) => void;
  onReleaseStick: () => void;
  onMoveStick: (stick: MatchstickPlace, destination: MatchstickPlace) => void;
};

/** 短い式で、棒が大きくなりすぎないようにする、数字の字の幅の上限。 */
const DIGIT_WIDTH_MAX_PX = 88;

const TARGET_THICKNESS = 0.3;

function getViewBox({ x, y, width, height }: BoardFrame): string {
  return `${x} ${y} ${width} ${height}`;
}

function getBoxStyle(frame: BoardFrame, { x, y, width, height }: BoardFrame) {
  return {
    left: `${((x - frame.x) / frame.width) * 100}%`,
    top: `${((y - frame.y) / frame.height) * 100}%`,
    width: `${(width / frame.width) * 100}%`,
    height: `${(height / frame.height) * 100}%`,
  };
}

function getTargetStyle(frame: BoardFrame, { x, y, angle }: StickPose) {
  const [width, height] =
    angle === 0
      ? [STICK_LENGTH, TARGET_THICKNESS]
      : [TARGET_THICKNESS, STICK_LENGTH];
  return getBoxStyle(frame, {
    x: x - width / 2,
    y: y - height / 2,
    width,
    height,
  });
}

function hasModifierKey(event: ReactKeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

export function MatchstickBoard({
  puzzle,
  board,
  liftedStick,
  interactionDisabled,
  refusal = null,
  placeOverlays,
  placeMarks,
  cellOverlays,
  touchLockPlaces,
  onlyDraggableStick = null,
  onLiftStick,
  onReleaseStick,
  onMoveStick,
}: MatchstickBoardProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const targetElementsRef = useRef(new Map<string, HTMLButtonElement>());
  const [cursor, setCursor] = useState<MatchstickPlace | null>(null);

  // マウスで押した棒へ移したフォーカスにも枠を出すブラウザがあるので、キーを使うまで枠を出さない。
  const [focusedByMouse, setFocusedByMouse] = useState(false);

  const pendingFocusRef = useRef<{ key: string; byMouse: boolean } | null>(
    null,
  );

  function focusTarget(target: MatchstickPlace, byMouse: boolean): void {
    setCursor(target);
    pendingFocusRef.current = { key: getMatchstickPlaceKey(target), byMouse };
  }

  // 持ち替えた棒のボタンは、描き直すまで無い。描き直した後に移す。
  useLayoutEffect(() => {
    const pendingFocus = pendingFocusRef.current;
    pendingFocusRef.current = null;
    if (pendingFocus === null) {
      return;
    }
    targetElementsRef.current
      .get(pendingFocus.key)
      ?.focus({ preventScroll: true });
    setFocusedByMouse(pendingFocus.byMouse);
  });

  const { drag, handlers } = useMatchstickPointerInput({
    puzzle,
    board,
    liftedStick,
    interactionDisabled,
    onlyDraggableStick,
    isScrollable(target) {
      return (
        touchLockPlaces !== undefined &&
        !(
          target instanceof Element &&
          target.closest("[data-matchstick-touch-lock]")
        )
      );
    },
    frameRef,
    onLiftStick,
    onReleaseStick,
    onMoveStick,
    onPressTarget(target, byMouse) {
      if (byMouse) {
        focusTarget(target, true);
      } else {
        setCursor(target);
      }
    },
  });

  const shownLiftedStick = interactionDisabled ? null : liftedStick;
  const shownBoard =
    shownLiftedStick === null ? board : liftMatchstick(board, shownLiftedStick);
  const frame = getBoardFrame(board);
  const scene: MatchstickScene = {
    startBoard: puzzle.startBoard,
    board,
    liftedStick: shownLiftedStick,
  };
  const getStickRef = useStickMotion(scene, refusal);
  const movedSticks = listPlacedMatchsticks(board).filter(
    (place) => !hasMatchstickAt(puzzle.startBoard, place),
  );
  // 解き終えたら、もとの場所はもう要らない。
  const tracedBoard = interactionDisabled ? board : puzzle.startBoard;
  const traces = listPlacedMatchsticks(tracedBoard).filter(
    (place) => !hasMatchstickAt(board, place),
  );
  // 棒が右に寄る「1」でも、どこからどこまでが1つの字かが分かるよう、空いた角に点を置く。持っている間は、置き場所の形で分かる。
  const cornerDots =
    shownLiftedStick === null ? listEmptyDigitCorners(board, tracedBoard) : [];

  function getStickAppearance(place: MatchstickPlace): "given" | "moved" {
    return movedSticks.some((stick) => isSameMatchstickPlace(stick, place))
      ? "moved"
      : "given";
  }
  const targets = listKeyboardTargets(board, shownLiftedStick);
  const targetPoses = targets.map((target) => getPlacePose(scene, target));
  const cursorIndex = findCursorIndex();

  /** 持てない棒を押したときのように、カーソルの所が選べなければ、持っている棒に合わせる。 */
  function findCursorIndex(): number {
    for (const place of [cursor, shownLiftedStick]) {
      const index = targets.findIndex(
        (target) => place !== null && isSameMatchstickPlace(target, place),
      );
      if (index >= 0) {
        return index;
      }
    }
    return 0;
  }

  const boardRef = useRef<HTMLDivElement>(null);
  useReleaseOnEscape(boardRef, shownLiftedStick !== null, () => {
    const focusInside = boardRef.current?.contains(document.activeElement);
    onReleaseStick();
    if (shownLiftedStick !== null && focusInside) {
      focusTarget(shownLiftedStick, false);
    }
  });

  function pressTarget(target: MatchstickPlace): void {
    setCursor(target);
    if (liftedStick === null) {
      onLiftStick(target);
    } else if (isSameMatchstickPlace(target, liftedStick)) {
      onReleaseStick();
    } else {
      onMoveStick(liftedStick, target);
    }
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>): void {
    if (interactionDisabled || hasModifierKey(event)) {
      return;
    }
    setFocusedByMouse(false);
    // 押し続けた Enter は click を繰り返し起こし、棒を持っては戻す。
    if (event.key === "Enter" && event.repeat) {
      event.preventDefault();
      return;
    }
    const direction = findArrowKeyDirection(event.key);
    if (direction === null) {
      return;
    }
    event.preventDefault();
    const nextTarget =
      targets[findNextTargetIndex(targetPoses, cursorIndex, direction)];
    if (nextTarget !== undefined) {
      focusTarget(nextTarget, false);
    }
  }

  const liftedPose = getLiftedPose();

  function getLiftedPose(): StickPose | null {
    if (shownLiftedStick === null) {
      return null;
    }
    const pose = getPlacePose(scene, shownLiftedStick);
    return drag === null
      ? pose
      : {
          ...drag.center,
          angle:
            drag.dropPlace === null
              ? pose.angle
              : getPlacePose(scene, drag.dropPlace).angle,
        };
  }

  return (
    // 棒は細く、置き場所が重なる所もあるので、棒ごとのボタンではなく盤の全体で押しを受けて、いちばん近い棒か置き場所を選ぶ。
    <div
      ref={boardRef}
      role="group"
      aria-label={`${MATCHSTICK_DISPLAY_NAME}盤面`}
      className={cn(
        // 端の棒の外側の押しも、画面の端まで受けられるよう、盤の周りの余白を盤の中に取る。
        "flex size-full select-none items-center justify-center p-(--matchstick-board-inset,0px) [-webkit-touch-callout:none]",
        touchLockPlaces === undefined ? "touch-none" : "touch-pan-y",
      )}
      {...handlers}
      onKeyDown={handleKeyDown}
      onBlur={() => setFocusedByMouse(false)}
    >
      <div
        ref={frameRef}
        className="relative w-full"
        style={{
          maxWidth: `${frame.width * DIGIT_WIDTH_MAX_PX}px`,
          aspectRatio: `${frame.width} / ${frame.height}`,
        }}
      >
        <svg
          viewBox={getViewBox(frame)}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full overflow-visible"
        >
          {cornerDots.map(({ x, y }) => (
            <circle
              key={`${x}:${y}`}
              cx={x}
              cy={y}
              r={playFigureProportions.dotRadius}
              className="fill-play-dot"
            />
          ))}
          <MatchstickRecesses
            tracePoses={traces.map((place) => getPlacePose(scene, place))}
            openPoses={shownLiftedStick === null ? [] : targetPoses}
            dropPose={
              drag?.dropPlace ? getPlacePose(scene, drag.dropPlace) : null
            }
          />
          {targets.map((target) => {
            const key = getMatchstickPlaceKey(target);
            const mark = placeMarks?.get(key);
            return (
              mark !== undefined && (
                <MatchstickPlaceMark
                  key={key}
                  pose={getPlacePose(scene, target)}
                  placeKey={key}
                  mark={mark}
                />
              )
            );
          })}
          {listPlacedMatchsticks(shownBoard).map((place) => (
            <Matchstick
              key={getMatchstickPlaceKey(place)}
              ref={getStickRef(getMatchstickPlaceKey(place))}
              pose={getPlacePose(scene, place)}
              appearance={getStickAppearance(place)}
            />
          ))}
          {listPlacedMatchsticks(shownBoard).map((place) => (
            <MatchstickFlame
              key={getMatchstickPlaceKey(place)}
              pose={getPlacePose(scene, place)}
              cellIndex={place.cellIndex}
            />
          ))}
        </svg>
        {targets.map(function renderTarget(target, index) {
          const key = getMatchstickPlaceKey(target);
          const pose = targetPoses[index];
          return pose === undefined ? null : (
            <button
              key={key}
              ref={(element) => {
                if (element === null) {
                  targetElementsRef.current.delete(key);
                } else {
                  targetElementsRef.current.set(key, element);
                }
              }}
              type="button"
              aria-label={getMatchstickTargetLabel(
                board,
                target,
                shownLiftedStick === null
                  ? "stick"
                  : isSameMatchstickPlace(target, shownLiftedStick)
                    ? "lifted-stick"
                    : "open-place",
              )}
              disabled={interactionDisabled}
              tabIndex={index === cursorIndex ? 0 : -1}
              onClick={() => pressTarget(target)}
              onFocus={() => setCursor(target)}
              style={getTargetStyle(frame, pose)}
              className={cn(
                "pointer-events-none absolute outline-none",
                !focusedByMouse &&
                  "focus-visible:outline-3 focus-visible:outline-play-line focus-visible:outline-solid",
              )}
            >
              {placeOverlays?.get(key)}
            </button>
          );
        })}
        {[...(cellOverlays ?? [])].map(([cellIndex, overlay]) => (
          <span
            key={cellIndex}
            aria-hidden="true"
            className="pointer-events-none absolute"
            style={getBoxStyle(frame, getCellBox(board, cellIndex))}
          >
            {overlay}
          </span>
        ))}
        {touchLockPlaces?.map((place) => {
          const { x, y } = getPlacePose(scene, place);
          return (
            <span
              key={getMatchstickPlaceKey(place)}
              data-matchstick-touch-lock=""
              aria-hidden="true"
              className="absolute size-11 -translate-1/2 touch-none"
              style={{
                left: `${((x - frame.x) / frame.width) * 100}%`,
                top: `${((y - frame.y) / frame.height) * 100}%`,
              }}
            />
          );
        })}
        {shownLiftedStick !== null && liftedPose !== null && (
          <div
            className="-translate-y-1.5 pointer-events-none absolute inset-0"
            style={{ filter: PLAY_LIFTED_SHADOW }}
          >
            <svg
              viewBox={getViewBox(frame)}
              aria-hidden="true"
              className="absolute inset-0 size-full overflow-visible"
            >
              <Matchstick
                pose={liftedPose}
                appearance={getStickAppearance(shownLiftedStick)}
                lifted
              />
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}
