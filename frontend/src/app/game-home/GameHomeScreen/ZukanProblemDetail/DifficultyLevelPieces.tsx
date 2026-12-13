import { useId } from "react";

import { createJigsawStrip } from "@/app/game-home/GameHomeScreen/ZukanProblemDetail/DifficultyLevelPieces/jigsaw-strip";
import type { DifficultyLevel } from "@/games/difficulty";

type DifficultyLevelPiecesProps = {
  level: DifficultyLevel;
};

const artworks = [
  {
    key: "compact",
    className: "lg:hidden",
    strip: createJigsawStrip(16),
    seamGap: 1,
  },
  {
    key: "large",
    className: "hidden lg:block",
    strip: createJigsawStrip(20),
    seamGap: 2,
  },
] as const;

export function DifficultyLevelPieces({ level }: DifficultyLevelPiecesProps) {
  const maskIdPrefix = useId();
  const filledCount = Number(level);

  return (
    <span aria-hidden="true" className="flex">
      {artworks.map(({ key, className, strip, seamGap }) => {
        const maskId = `${maskIdPrefix}-${key}`;
        return (
          <svg
            key={key}
            width={strip.width}
            height={strip.height}
            viewBox={`0 0 ${strip.width} ${strip.height}`}
            className={className}
          >
            <defs>
              { }
              <mask id={maskId}>
                <rect width={strip.width} height={strip.height} fill="#fff" />
                <g fill="none" stroke="#000" strokeWidth={seamGap}>
                  {strip.seams.map((seam) => (
                    <path key={seam} d={seam} />
                  ))}
                </g>
              </mask>
            </defs>
            <g mask={`url(#${maskId})`}>
              {strip.cellOutlines.map((cell, index) => (
                <path
                  key={cell}
                  d={cell}
                  className={
                    index < filledCount
                      ? "fill-muted-foreground"
                      : "fill-border"
                  }
                />
              ))}
            </g>
          </svg>
        );
      })}
    </span>
  );
}
