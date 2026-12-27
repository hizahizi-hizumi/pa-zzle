import type { ReactNode } from "react";

import { HowToPlayPhrases } from "@/components/HowToPlayPhrases";
import {
  type HowToPlayAvailability,
  howToPlayAvailabilityClassNames,
} from "@/components/how-to-play-availability";
import { cn } from "@/lib/utils";

type HowToPlaySectionProps = {
  title: string;
  value?: string;
  availability?: HowToPlayAvailability;
  lead?: string;
  children?: ReactNode;
};

export function HowToPlaySection({
  title,
  value,
  availability = "always",
  lead,
  children,
}: HowToPlaySectionProps) {
  return (
    <section
      className={cn("space-y-4", howToPlayAvailabilityClassNames[availability])}
    >
      <h3 className="flex items-baseline justify-between gap-x-4 border-b pb-2 text-section-title">
        <span>
          <HowToPlayPhrases text={title} />
        </span>
        {value ? (
          // 読み上げと見出しの名前で、名前と値をつなげて読ませないための空白。
          <>
            {" "}
            <span className="tabular-nums">{value}</span>
          </>
        ) : null}
      </h3>
      {lead ? (
        <p className="text-body">
          <HowToPlayPhrases text={lead} />
        </p>
      ) : null}
      {children ? <ol className="space-y-4">{children}</ol> : null}
    </section>
  );
}
