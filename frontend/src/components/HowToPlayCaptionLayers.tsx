import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type HowToPlayCaptionLayer = {
  id: string;
  shown: boolean;
  content: ReactNode;
};

type HowToPlayCaptionLayersProps = {
  layers: readonly HowToPlayCaptionLayer[];
};

export function HowToPlayCaptionLayers({
  layers,
}: HowToPlayCaptionLayersProps) {
  return (
    <span className="grid">
      {layers.map(({ id, shown, content }) => (
        <span
          key={id}
          aria-hidden={!shown}
          data-how-to-play-caption-layer={id}
          className={cn(
            "col-start-1 row-start-1 flex items-center justify-center",
            shown ? null : "invisible",
          )}
        >
          {content}
        </span>
      ))}
    </span>
  );
}
