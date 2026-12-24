import { memo } from "react";

import type {
  TrialPearl,
  TrialWorld,
} from "@/games/pearl-loop/ui/trial/trial-world";

type TrialPearlMarkProps = { world: TrialWorld; pearl: TrialPearl };

function getPassageKey({ directions }: TrialPearl): string {
  return directions.map(({ x, y }) => `${x},${y}`).join(" ");
}

function haveSameLook(
  one: TrialPearlMarkProps,
  other: TrialPearlMarkProps,
): boolean {
  return (
    one.world === other.world &&
    one.pearl.cell === other.pearl.cell &&
    one.pearl.pearl === other.pearl.pearl &&
    one.pearl.state === other.pearl.state &&
    one.pearl.violated === other.pearl.violated &&
    one.pearl.center.x === other.pearl.center.x &&
    one.pearl.center.y === other.pearl.center.y &&
    getPassageKey(one.pearl) === getPassageKey(other.pearl)
  );
}

function TrialPearlMarkContent({ world, pearl }: TrialPearlMarkProps) {
  return (
    <g data-pearl={pearl.cell}>
      {world.renderPearl(pearl)}
      <g key={getPassageKey(pearl)} data-passage className="trial-passage">
        {world.renderPassage(pearl)}
      </g>
    </g>
  );
}

// 真珠1つに10個ほどの図形があるので、1本引くたびに描き直すのは、姿の変わる真珠だけにする。
export const TrialPearlMark = memo(TrialPearlMarkContent, haveSameLook);
