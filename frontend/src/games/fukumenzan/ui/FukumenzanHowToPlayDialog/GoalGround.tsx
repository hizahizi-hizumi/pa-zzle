import type { CSSProperties, ReactNode } from "react";

import { FukumenzanGround } from "@/games/fukumenzan/ui/FukumenzanGround";

type GoalGroundProps = {
  children: ReactNode;
};

// 盤面の幅上限は式のマスで守るため、紙自体は狭めない。
const groundStyle = { width: "100cqw" } satisfies CSSProperties;

export function GoalGround({ children }: GoalGroundProps) {
  return (
    <div
      className="relative isolate flex justify-center overflow-hidden rounded-lg p-2"
      style={groundStyle}
    >
      <div className="absolute inset-0 -z-10">
        <FukumenzanGround />
      </div>
      {children}
    </div>
  );
}
