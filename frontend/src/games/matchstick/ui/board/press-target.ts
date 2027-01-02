import {
  isSameMatchstickPlace,
  listMatchstickOpenPlaces,
  listMatchstickSticks,
  type MatchstickBoard,
  type MatchstickPlace,
} from "@/games/matchstick/puzzle/board";
import {
  liftMatchstick,
  listMatchstickDestinations,
} from "@/games/matchstick/puzzle/moves";
import {
  type BoardPoint,
  getDistanceToOperatorHalf,
  getDistanceToStick,
  getPlacePose,
  listPlacedSticks,
} from "@/games/matchstick/ui/board/board-geometry";

/** 棒や置き場所から、ここまで離れた押しを受ける。 */
const PRESS_REACH_PX = 24;

/** 棒を持っている間は、置き場所よりこれだけ近い棒を押したときにだけ、その棒へ持ち替える。 */
const SWITCH_MARGIN_PX = 4;

type Candidate = { place: MatchstickPlace; distance: number };

function findNearest(candidates: readonly Candidate[]): Candidate | null {
  return candidates.reduce<Candidate | null>(
    (nearest, candidate) =>
      nearest === null || candidate.distance < nearest.distance
        ? candidate
        : nearest,
    null,
  );
}

function measureSticks(board: MatchstickBoard, point: BoardPoint): Candidate[] {
  const placed = listPlacedSticks(board);
  return listMatchstickSticks(board).map((place) => ({
    place,
    // 記号の字は、どの棒を押しても、持てる1本を押したことにする。
    distance: Math.min(
      ...placed
        .filter(
          (stick) =>
            stick.place.cellIndex === place.cellIndex &&
            (board[place.cellIndex]?.kind === "operator" ||
              stick.place.slot === place.slot),
        )
        .map(({ pose }) => getDistanceToStick(pose, point)),
    ),
  }));
}

function measurePlaces(board: MatchstickBoard, point: BoardPoint): Candidate[] {
  const places = listMatchstickOpenPlaces(board);
  return places.map((place) => {
    const sharesOperator =
      board[place.cellIndex]?.kind === "operator" &&
      places.filter(({ cellIndex }) => cellIndex === place.cellIndex).length >
        1;
    return {
      place,
      distance: sharesOperator
        ? getDistanceToOperatorHalf(board, place, point)
        : getDistanceToStick(getPlacePose(board, place), point),
    };
  });
}

function findWithinReach(
  nearest: Candidate | null,
  pixelsPerUnit: number,
): MatchstickPlace | null {
  return nearest !== null && nearest.distance * pixelsPerUnit <= PRESS_REACH_PX
    ? nearest.place
    : null;
}

/** 棒を持っていないときに、押した棒。 */
export function findPressedStick(
  board: MatchstickBoard,
  point: BoardPoint,
  pixelsPerUnit: number,
): MatchstickPlace | null {
  return findWithinReach(
    findNearest(measureSticks(board, point)),
    pixelsPerUnit,
  );
}

export type LiftedPress =
  | { kind: "place"; place: MatchstickPlace }
  | { kind: "switch"; stick: MatchstickPlace }
  | { kind: "release" };

/** 棒を持っているときに、押した所ですること。 */
export function findLiftedPress(
  board: MatchstickBoard,
  liftedStick: MatchstickPlace,
  point: BoardPoint,
  pixelsPerUnit: number,
): LiftedPress {
  const lifted = liftMatchstick(board, liftedStick);
  const nearestPlace = findNearest(measurePlaces(lifted, point));
  const nearestStick = findNearest(
    measureSticks(board, point).filter(
      ({ place }) => !isSameMatchstickPlace(place, liftedStick),
    ),
  );
  const switches =
    nearestStick !== null &&
    (nearestPlace === null ||
      (nearestPlace.distance - nearestStick.distance) * pixelsPerUnit >=
        SWITCH_MARGIN_PX);
  if (switches) {
    const stick = findWithinReach(nearestStick, pixelsPerUnit);
    return stick === null ? { kind: "release" } : { kind: "switch", stick };
  }
  const place = findWithinReach(nearestPlace, pixelsPerUnit);
  return place === null || isSameMatchstickPlace(place, liftedStick)
    ? { kind: "release" }
    : { kind: "place", place };
}

/** 引っ張っている棒を `point` で離したときに、置く場所。持ち上げる前の場所も返す。 */
export function findDropPlace(
  board: MatchstickBoard,
  liftedStick: MatchstickPlace,
  point: BoardPoint,
  pixelsPerUnit: number,
): MatchstickPlace | null {
  return findWithinReach(
    findNearest(measurePlaces(liftMatchstick(board, liftedStick), point)),
    pixelsPerUnit,
  );
}

/** キーで選べる所。棒を持っていなければ棒、持っていれば置ける場所。 */
export function listKeyboardTargets(
  board: MatchstickBoard,
  liftedStick: MatchstickPlace | null,
): MatchstickPlace[] {
  return liftedStick === null
    ? listMatchstickSticks(board)
    : listMatchstickDestinations(board, liftedStick);
}
