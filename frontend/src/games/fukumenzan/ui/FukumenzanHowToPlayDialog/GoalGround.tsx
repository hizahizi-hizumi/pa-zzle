import type { CSSProperties, ReactNode } from "react";

type GoalGroundProps = {
  children: ReactNode;
};

// 盤面の幅上限は式のマスで守るため、背景は狭めない。
const groundStyle = { width: "100cqw" } satisfies CSSProperties;

export function GoalGround({ children }: GoalGroundProps) {
  return (
    <div
      className="relative flex justify-center overflow-hidden bg-play-ground p-2"
      style={groundStyle}
    >
      {children}
    </div>
  );
}
