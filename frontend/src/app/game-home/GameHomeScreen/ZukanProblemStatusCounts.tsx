import {
  getZukanProblemStatusColorClassName,
  zukanProblemStatusLabels,
  zukanProblemStatusOrder,
} from "@/app/game-home/GameHomeScreen/zukan-problem-appearance";
import { ZukanPieceSwatch } from "@/features/zukan/ui/ZukanPieceSwatch";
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
      className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-meta min-[360px]:gap-x-2 lg:w-full lg:flex-col lg:flex-nowrap lg:items-stretch lg:gap-y-2 lg:text-supporting"
    >
      {}
      {zukanProblemStatusOrder.map((status) => (
        <li
          key={status}
          aria-label={`${zukanProblemStatusLabels[status]} ${counts[status]}問`}
          className="flex items-center gap-0.5 whitespace-nowrap min-[360px]:gap-1 lg:gap-2"
        >
          <span
            aria-hidden="true"
            className={`size-4 shrink-0 ${getZukanProblemStatusColorClassName(status)}`}
          >
            <ZukanPieceSwatch status={status} />
          </span>
          <span
            aria-hidden="true"
            className="hidden text-muted-foreground lg:inline"
          >
            {zukanProblemStatusLabels[status]}
          </span>
          <span className="font-medium text-foreground tabular-nums lg:ms-auto">
            {counts[status]}
          </span>
        </li>
      ))}
    </ul>
  );
}
