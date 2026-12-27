import { ZukanPieceSwatch } from "@/features/zukan/ui/ZukanPieceSwatch";
import {
  getZukanProblemStatusColorClassName,
  zukanProblemStatusLabels,
  zukanProblemStatusOrder,
} from "@/features/zukan/ui/zukan-problem-status-appearance";
import type { ZukanProblemStatus } from "@/features/zukan/zukan-collection";

type ZukanProblemStatusCountsProps = {
  counts: Readonly<Record<ZukanProblemStatus, number>>;
};

export function ZukanProblemStatusCounts({
  counts,
}: ZukanProblemStatusCountsProps) {
  return (
    <ul
      aria-label="状態ごとの問題の数"
      className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 text-meta lg:w-full lg:flex-col lg:flex-nowrap lg:items-stretch lg:gap-y-2 lg:text-supporting"
    >
      {zukanProblemStatusOrder.map((status) => (
        <li
          key={status}
          aria-label={`${zukanProblemStatusLabels[status]} ${counts[status]}問`}
          className={`flex items-center gap-0.5 whitespace-nowrap min-[390px]:gap-1 lg:gap-2 ${counts[status] === 0 ? "opacity-45" : ""}`}
        >
          <span
            aria-hidden="true"
            data-count-pop=""
            className={`size-4 shrink-0 origin-right ${getZukanProblemStatusColorClassName(status)}`}
          >
            <ZukanPieceSwatch status={status} />
          </span>
          <span
            aria-hidden="true"
            className="hidden text-muted-foreground lg:inline"
          >
            {zukanProblemStatusLabels[status]}
          </span>
          <span
            data-count-pop=""
            className="origin-left font-medium text-foreground tabular-nums lg:ms-auto lg:origin-right"
          >
            {counts[status]}
          </span>
        </li>
      ))}
    </ul>
  );
}
