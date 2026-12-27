import type { ReactNode } from "react";

type WallLabelProps = {
  children: ReactNode;
  padding?: "none" | "regular";
};

export function WallLabel({ children, padding = "regular" }: WallLabelProps) {
  return (
    <div className={`bg-card ${padding === "regular" ? "p-4 sm:p-6" : ""}`}>
      {children}
    </div>
  );
}
