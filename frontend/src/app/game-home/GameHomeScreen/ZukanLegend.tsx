import type { RefObject } from "react";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";
import { ZukanPieceSwatch } from "@/features/zukan/ui/ZukanPieceSwatch";
import {
  getZukanProblemStatusColorClassName,
  zukanProblemStatusLabels,
  zukanProblemStatusOrder,
} from "@/features/zukan/ui/zukan-problem-status-appearance";

type ZukanLegendProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  statusCountsRef: RefObject<HTMLElement | null>;
};

export function ZukanLegend({
  open,
  onOpenChange,
  statusCountsRef,
}: ZukanLegendProps) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverAnchor virtualRef={statusCountsRef} />
      <PopoverContent align="start">
        <ul
          aria-label="マスの見方"
          className="grid grid-cols-2 gap-x-4 gap-y-2 text-supporting"
        >
          {zukanProblemStatusOrder.map((status) => (
            <li key={status} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={`size-4 shrink-0 ${getZukanProblemStatusColorClassName(status)}`}
              >
                <ZukanPieceSwatch status={status} />
              </span>
              {zukanProblemStatusLabels[status]}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
