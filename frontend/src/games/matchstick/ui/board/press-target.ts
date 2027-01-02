import {
  isSameMatchstickPlace,
  listMatchstickSticks,
  type MatchstickBoard,
  type MatchstickPlace,
} from "@/games/matchstick/puzzle/board";
import { listMatchstickDestinations } from "@/games/matchstick/puzzle/moves";
import {
  type BoardPoint,
  getDistanceToOperatorCell,
  getDistanceToStick,
  getPlacePose,
  type MatchstickScene,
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

/**
 * `places` のそれぞれの、`point` までの距離。
 * 記号の字は、棒と置き場所が重なって線までの距離では押し分けられないので、字の全体で押しを受け、高さのいちばん近い1つだけを選べるようにする。
 */
function measurePlaces(
  scene: MatchstickScene,
  places: readonly MatchstickPlace[],
  point: BoardPoint,
): Candidate[] {
  const { board } = scene;
  const operatorPlaces = new Map<number, Candidate>();
  const digitPlaces: Candidate[] = [];
  for (const place of places) {
    const pose = getPlacePose(scene, place);
    if (board[place.cellIndex]?.kind === "digit") {
      digitPlaces.push({ place, distance: getDistanceToStick(pose, point) });
      continue;
    }
    const heightDifference = Math.abs(pose.y - point.y);
    const nearest = operatorPlaces.get(place.cellIndex);
    if (nearest === undefined || heightDifference < nearest.distance) {
      operatorPlaces.set(place.cellIndex, {
        place,
        distance: heightDifference,
      });
    }
  }
  return [
    ...digitPlaces,
    ...[...operatorPlaces.values()].map(({ place }) => ({
      place,
      distance: getDistanceToOperatorCell(board, place.cellIndex, point),
    })),
  ];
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
  scene: MatchstickScene,
  point: BoardPoint,
  pixelsPerUnit: number,
): MatchstickPlace | null {
  return findWithinReach(
    findNearest(measurePlaces(scene, listMatchstickSticks(scene.board), point)),
    pixelsPerUnit,
  );
}

export type LiftedPress =
  | { kind: "place"; place: MatchstickPlace }
  | { kind: "switch"; stick: MatchstickPlace }
  | { kind: "release" };

/** 棒を持っているときに、押した所ですること。 */
export function findLiftedPress(
  scene: MatchstickScene,
  liftedStick: MatchstickPlace,
  point: BoardPoint,
  pixelsPerUnit: number,
): LiftedPress {
  const nearestPlace = findNearest(
    measurePlaces(
      { ...scene, liftedStick },
      listMatchstickDestinations(scene.board, liftedStick),
      point,
    ),
  );
  const nearestStick = findNearest(
    measurePlaces(
      { ...scene, liftedStick },
      listMatchstickSticks(scene.board).filter(
        (stick) => !isSameMatchstickPlace(stick, liftedStick),
      ),
      point,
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
  scene: MatchstickScene,
  liftedStick: MatchstickPlace,
  point: BoardPoint,
  pixelsPerUnit: number,
): MatchstickPlace | null {
  return findWithinReach(
    findNearest(
      measurePlaces(
        { ...scene, liftedStick },
        listMatchstickDestinations(scene.board, liftedStick),
        point,
      ),
    ),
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
