import { createLucideIcon } from "lucide-react";

// lucide の Dot は盤の印の半分ほどの大きさなので、盤の印と同じ大きさの丸を描く。
export const PlayMarkDot = createLucideIcon("play-mark-dot", [
  [
    "circle",
    { cx: "12", cy: "12", r: "2.75", fill: "currentColor", key: "dot" },
  ],
]);
