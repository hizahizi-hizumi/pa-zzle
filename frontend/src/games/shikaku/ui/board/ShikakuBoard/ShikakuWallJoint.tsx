import { useLayoutEffect, useRef } from "react";

import type { ShikakuRoomRectangle } from "@/games/shikaku/puzzle/rooms";
import { CELL_UNIT } from "@/games/shikaku/ui/board/board-geometry";
import { animateWallJoint } from "@/games/shikaku/ui/board/ShikakuBoard/room-motion";
import { prefersReducedMotion } from "@/lib/motion";

type ShikakuWallJointProps = {
  room: ShikakuRoomRectangle;
  /** 描き始めに、壁を引き終えるまで隠す。 */
  entering: boolean;
};

const JOINT_WIDTH = 6;

/** 隣り合う部屋の壁の継ぎ目から、下の方眼が細く見えないよう、部屋の下に敷く線。 */
export function ShikakuWallJoint({ room, entering }: ShikakuWallJointProps) {
  const jointRef = useRef<SVGRectElement>(null);
  const enteringRef = useRef(entering);
  useLayoutEffect(() => {
    if (enteringRef.current && !prefersReducedMotion()) {
      enteringRef.current = false;
      animateWallJoint(jointRef.current);
    }
  }, []);

  return (
    <rect
      ref={jointRef}
      className="fill-none stroke-(--floor-plan-wall)"
      strokeWidth={JOINT_WIDTH}
      x={room.left * CELL_UNIT}
      y={room.top * CELL_UNIT}
      width={room.width * CELL_UNIT}
      height={room.height * CELL_UNIT}
    />
  );
}
