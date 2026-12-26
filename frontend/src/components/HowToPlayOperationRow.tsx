import type { ReactNode } from "react";

import { HowToPlayPhrases } from "@/components/HowToPlayPhrases";
import { howToPlayOperationColumnsClassName } from "@/components/how-to-play-layout";
import { cn } from "@/lib/utils";

type HowToPlayOperationRowProps = {
  visual: ReactNode;
  text: string;
  note?: string;
};

export function HowToPlayOperationRow({
  visual,
  text,
  note,
}: HowToPlayOperationRowProps) {
  return (
    <li className={cn("items-center", howToPlayOperationColumnsClassName)}>
      {/* 白い紙の上では白いボタンの形が見えないので、輪郭を引かせる。 */}
      <span className="flex [--play-touch-outline:var(--play-line-color)]">
        {visual}
      </span>
      <p>
        <span className="block text-body">
          <HowToPlayPhrases text={text} />
        </span>
        {note ? (
          <span className="mt-1 block text-muted-foreground text-supporting">
            <HowToPlayPhrases text={note} />
          </span>
        ) : null}
      </p>
    </li>
  );
}
