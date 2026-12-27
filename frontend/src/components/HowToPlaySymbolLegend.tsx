import type { ReactNode } from "react";

import { HowToPlayVerdictLine } from "@/components/HowToPlayVerdictLine";

export type HowToPlaySymbolLegendItem = {
  id: string;
  symbol: ReactNode;
  label: string;
};

type HowToPlaySymbolLegendProps = {
  lead?: string;
  items: readonly HowToPlaySymbolLegendItem[];
};

// 言葉が長く、狭い面では1行に並ばない凡例のために、記号ごとに行を分ける。
export function HowToPlaySymbolLegend({
  lead,
  items,
}: HowToPlaySymbolLegendProps) {
  return (
    <span className="flex flex-col items-center gap-2">
      {lead === undefined ? null : <span>{lead}</span>}
      <span className="flex flex-col gap-1">
        {items.map(({ id, symbol, label }) => (
          <HowToPlayVerdictLine key={id} mark={symbol}>
            {label}
          </HowToPlayVerdictLine>
        ))}
      </span>
    </span>
  );
}
