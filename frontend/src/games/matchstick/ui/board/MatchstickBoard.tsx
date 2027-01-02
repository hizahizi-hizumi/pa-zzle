import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useRef,
  useState,
} from "react";

import { PLAY_LIFTED_SHADOW } from "@/components/play-part-styles";
import { findArrowKeyDirection } from "@/games/arrow-key-direction";
import { MATCHSTICK_DISPLAY_NAME } from "@/games/matchstick/display-name";
import {
  getMatchstickPlaceKey,
  isSameMatchstickPlace,
  listPlacedMatchsticks,
  type MatchstickBoard as MatchstickBoardCells,
  type MatchstickPlace,
} from "@/games/matchstick/puzzle/board";
import {
  liftMatchstick,
  listMatchstickDestinations,
  type MatchstickPuzzle,
} from "@/games/matchstick/puzzle/moves";
import {
  type BoardFrame,
  getBoardFrame,
  getPlacePose,
  STICK_LENGTH,
  type StickPose,
} from "@/games/matchstick/ui/board/board-geometry";
import { findNextTargetIndex } from "@/games/matchstick/ui/board/keyboard-input";
import { Matchstick } from "@/games/matchstick/ui/board/MatchstickBoard/Matchstick";
import { getMatchstickTargetLabel } from "@/games/matchstick/ui/board/place-label";
import { listKeyboardTargets } from "@/games/matchstick/ui/board/press-target";
import { useMatchstickPointerInput } from "@/games/matchstick/ui/board/use-matchstick-pointer-input";
import { useMatchstickSlide } from "@/games/matchstick/ui/board/use-matchstick-slide";
import { cn } from "@/lib/utils";

type MatchstickBoardProps = {
  puzzle: MatchstickPuzzle;
  board: MatchstickBoardCells;
  /** 持ち上げている棒。`board` には、元の場所にあるものとして入っている。 */
  liftedStick: MatchstickPlace | null;
  interactionDisabled: boolean;
  /** 棒か置き場所に重ねる物。キーは `getMatchstickPlaceKey`。押しを通す物にする。 */
  placeOverlays?: ReadonlyMap<string, ReactNode>;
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

function getTargetStyle(frame: BoardFrame, { x, y, angle }: StickPose) {
  const [width, height] =
    angle === 0
      ? [STICK_LENGTH, TARGET_THICKNESS]
      : [TARGET_THICKNESS, STICK_LENGTH];
  return {
    left: `${((x - width / 2 - frame.x) / frame.width) * 100}%`,
    top: `${((y - height / 2 - frame.y) / frame.height) * 100}%`,
    width: `${(width / frame.width) * 100}%`,
    height: `${(height / frame.height) * 100}%`,
  };
}

function hasModifierKey(event: ReactKeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

export function MatchstickBoard({
  puzzle,
  board,
  liftedStick,
  interactionDisabled,
  placeOverlays,
  onLiftStick,
  onReleaseStick,
  onMoveStick,
}: MatchstickBoardProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const targetElementsRef = useRef(new Map<string, HTMLButtonElement>());
  const [cursor, setCursor] = useState<MatchstickPlace | null>(null);

  // マウスで押した棒へ移したフォーカスにも枠を出すブラウザがあるので、キーを使うまで枠を出さない。
  const [focusedByMouse, setFocusedByMouse] = useState(false);

  function focusTarget(target: MatchstickPlace, byMouse: boolean): void {
    setCursor(target);
    targetElementsRef.current
      .get(getMatchstickPlaceKey(target))
      ?.focus({ preventScroll: true });
    setFocusedByMouse(byMouse);
  }

  const { drag, handlers } = useMatchstickPointerInput({
    puzzle,
    board,
    liftedStick,
    interactionDisabled,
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
  const getSlideRef = useMatchstickSlide(board, shownLiftedStick);
  const targets = listKeyboardTargets(board, shownLiftedStick);
  const targetPoses = targets.map((target) =>
    getPlacePose(board, shownLiftedStick, target),
  );
  const cursorIndex = Math.max(
    0,
    targets.findIndex(
      (target) => cursor !== null && isSameMatchstickPlace(target, cursor),
    ),
  );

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
    if (event.key === "Escape" && liftedStick !== null) {
      event.preventDefault();
      event.stopPropagation();
      onReleaseStick();
      focusTarget(liftedStick, false);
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
    const pose = getPlacePose(board, shownLiftedStick, shownLiftedStick);
    return drag === null
      ? pose
      : {
          ...drag.center,
          angle:
            drag.dropPlace === null
              ? pose.angle
              : getPlacePose(board, shownLiftedStick, drag.dropPlace).angle,
        };
  }

  return (
    // 棒は細く、置き場所が重なる所もあるので、棒ごとのボタンではなく盤の全体で押しを受けて、いちばん近い棒か置き場所を選ぶ。
    <div
      role="group"
      aria-label={`${MATCHSTICK_DISPLAY_NAME}盤面`}
      className="flex size-full touch-none select-none items-center justify-center [-webkit-touch-callout:none]"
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
          {shownLiftedStick !== null &&
            listMatchstickDestinations(board, shownLiftedStick).map((place) => (
              <Matchstick
                key={getMatchstickPlaceKey(place)}
                pose={getPlacePose(board, shownLiftedStick, place)}
                appearance={
                  drag?.dropPlace &&
                  isSameMatchstickPlace(place, drag.dropPlace)
                    ? "drop-place"
                    : "open-place"
                }
              />
            ))}
          {listPlacedMatchsticks(shownBoard).map((place) => (
            <Matchstick
              key={getMatchstickPlaceKey(place)}
              ref={getSlideRef(getMatchstickPlaceKey(place))}
              pose={getPlacePose(board, shownLiftedStick, place)}
              appearance="stick"
              glowCellIndex={place.cellIndex}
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
        {liftedPose !== null && (
          <div
            className="-translate-y-1.5 pointer-events-none absolute inset-0"
            style={{ filter: PLAY_LIFTED_SHADOW }}
          >
            <svg
              viewBox={getViewBox(frame)}
              aria-hidden="true"
              className="absolute inset-0 size-full overflow-visible"
            >
              <Matchstick pose={liftedPose} appearance="stick" />
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}
