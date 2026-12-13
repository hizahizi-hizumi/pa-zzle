import type { ReactNode } from "react";

import { HowToPlayPhrases } from "@/components/HowToPlayPhrases";
import { howToPlayOperationColumnsClassName } from "@/components/how-to-play-layout";
import { cn } from "@/lib/utils";

type HowToPlayOperationRowProps = {
  /** プレイ画面のボタンと同じ見た目の静止の図。プレイ画面の丸いボタン（48px）の幅までにする。 */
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
      <span className="flex">{visual}</span>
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
