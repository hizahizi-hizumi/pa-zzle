import { useLayoutEffect, useRef, useState } from "react";

import type { RopeUntangleBlockNotice } from "@/games/rope-untangle/play/use-rope-untangle-play";
import type {
  RopeUntangleBoard,
  RopeUntangleRope,
  RopeUntangleRopes,
} from "@/games/rope-untangle/puzzle/board";
import type { RopeCurve } from "@/games/rope-untangle/puzzle/board-geometry";
import {
  getDistance,
  getHolePoints,
  type RopeUntanglePoint,
} from "@/games/rope-untangle/puzzle/board-geometry";
import { listNewlyUntangledRopeIds } from "@/games/rope-untangle/puzzle/rules";
import { useFrameClock } from "@/games/rope-untangle/ui/board/RopeUntangleBoard/use-frame-clock";
import {
  getLooseningEndScale,
  isRopeMotionFinished,
  listLooseningLights,
  locateSlidingEnd,
  type RopeEndIndex,
  type RopeMotion,
  shapeRope,
} from "@/games/rope-untangle/ui/board/rope-motion";
import { prefersReducedMotion } from "@/lib/motion";

/** 指に付いている端と、それを描く所。 */
export type HeldEnd = { hole: number; point: RopeUntanglePoint };

type DrawnEnd = { hole: number; held: boolean; point: RopeUntanglePoint };

type RopeMotionsOptions = {
  board: RopeUntangleBoard;
  ropes: RopeUntangleRopes;
  heldEnd: HeldEnd | null;
  blockNotice: RopeUntangleBlockNotice | null;
};

export type RopeMotions = ReturnType<typeof useRopeMotions>;

const endIndexes: readonly RopeEndIndex[] = [0, 1];

/** これより近い所からは滑らせない。盤の座標。 */
const ARRIVED_DISTANCE = 1;

/** 盤の変化を、ロープの動きにする。盤の状態はすぐ変わるので、動いている間も次の操作を受けられる。 */
export function useRopeMotions({
  board,
  ropes,
  heldEnd,
  blockNotice,
}: RopeMotionsOptions) {
  const holePoints = getHolePoints(board.holeCount);
  const [motions, setMotions] = useState<readonly RopeMotion[]>([]);
  /** 端が穴に着いたロープの並び。ほどけた色は、端が着いてから変える。 */
  const [landedRopes, setLandedRopes] = useState(ropes);
  const now = useFrameClock(motions.length > 0);
  const drawnEndsRef = useRef(new Map<string, DrawnEnd>());
  const shownNoticeIdRef = useRef(blockNotice?.id ?? null);
  const lastMovedHoleRef = useRef(0);

  const slidingRopeIds = motions.flatMap((motion) =>
    motion.type === "slide" && !isRopeMotionFinished(motion, now)
      ? [motion.ropeId]
      : [],
  );

  function locateEnd({ id, holes }: RopeUntangleRope, endIndex: RopeEndIndex) {
    const hole = holes[endIndex];
    return heldEnd?.hole === hole
      ? heldEnd.point
      : locateSlidingEnd(motions, id, endIndex, holePoints[hole]!, now);
  }

  function getRopeCurve(rope: RopeUntangleRope): RopeCurve {
    return shapeRope(
      locateEnd(rope, 0),
      locateEnd(rope, 1),
      rope.id,
      motions,
      now,
    );
  }

  function getEndScale(ropeId: number): number {
    return getLooseningEndScale(ropeId, motions, now);
  }

  function listRopeLights(ropeId: number) {
    return listLooseningLights(ropeId, motions, now);
  }

  /** 前に描いた所から、今の穴まで離れている端。 */
  function listNewSlides(startedAt: number): RopeMotion[] {
    return ropes.flatMap((rope) =>
      endIndexes.flatMap((endIndex): RopeMotion[] => {
        const key = `${rope.id}:${endIndex}`;
        const hole = rope.holes[endIndex];
        const held = heldEnd?.hole === hole;
        const before = drawnEndsRef.current.get(key);
        const released =
          before !== undefined &&
          !held &&
          (before.held || before.hole !== hole);
        const slides =
          released &&
          !prefersReducedMotion() &&
          getDistance(before.point, holePoints[hole]!) > ARRIVED_DISTANCE;
        if (before !== undefined && before.hole !== hole) {
          lastMovedHoleRef.current = hole;
        }
        const point = slides ? before.point : locateEnd(rope, endIndex);
        drawnEndsRef.current.set(key, { hole, held, point });
        return slides
          ? [
              {
                type: "slide",
                ropeId: rope.id,
                endIndex,
                from: point,
                startedAt,
              },
            ]
          : [];
      }),
    );
  }

  function listNewTugs(startedAt: number): RopeMotion[] {
    if (blockNotice === null || blockNotice.id === shownNoticeIdRef.current) {
      return [];
    }
    shownNoticeIdRef.current = blockNotice.id;
    const { hole, block } = blockNotice;
    return prefersReducedMotion()
      ? []
      : ropes
          .filter(({ holes }) => holes.includes(hole))
          .map(({ id, holes }) => ({
            type: "tug",
            ropeId: id,
            endIndex: holes[0] === hole ? 0 : 1,
            pinned: block.reason === "pinned",
            startedAt,
          }));
  }

  // 前に描いた所から動かすので、描くたびに、画面に出る前に比べる。
  useLayoutEffect(() => {
    const startedAt = performance.now();
    const slides = listNewSlides(startedAt);
    const landed =
      slides.length === 0 &&
      slidingRopeIds.length === 0 &&
      landedRopes !== ropes;
    const loosened: RopeMotion[] =
      landed && !prefersReducedMotion()
        ? listNewlyUntangledRopeIds(landedRopes, ropes).map((ropeId) => ({
            type: "loosen",
            ropeId,
            startedAt,
          }))
        : [];
    const started = [...slides, ...listNewTugs(startedAt), ...loosened];
    if (landed) {
      setLandedRopes(ropes);
    }
    const replaced = new Set(started.map(getMotionKey));
    const remaining = motions.filter(
      (motion) =>
        !isRopeMotionFinished(motion, now) &&
        !replaced.has(getMotionKey(motion)),
    );
    if (started.length > 0 || remaining.length < motions.length) {
      setMotions([...remaining, ...started]);
    }
  });

  return {
    getRopeCurve,
    getEndScale,
    listRopeLights,
    slidingRopeIds,
    /** 色を決めるロープの並び。 */
    coloredRopes: slidingRopeIds.length > 0 ? landedRopes : ropes,
    lastMovedHoleRef,
  };
}

function getMotionKey(motion: RopeMotion): string {
  return motion.type === "slide"
    ? `slide:${motion.ropeId}:${motion.endIndex}`
    : `${motion.type}:${motion.ropeId}`;
}
