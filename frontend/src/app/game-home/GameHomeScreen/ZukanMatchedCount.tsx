type ZukanMatchedCountProps = {
  matchedCount: number | null;
  problemCount: number;
};

export function ZukanMatchedCount({
  matchedCount,
  problemCount,
}: ZukanMatchedCountProps) {
  const isFiltering = matchedCount !== null;
  return (
    <p
      aria-hidden={!isFiltering}
      data-matched-count=""
      className={`shrink-0 text-meta whitespace-nowrap text-muted-foreground ${isFiltering ? "" : "invisible lg:hidden"}`}
    >
      該当{" "}
      <span className="inline-grid justify-items-end font-medium text-foreground tabular-nums">
        <span aria-hidden="true" className="invisible col-start-1 row-start-1">
          {"0".repeat(String(problemCount).length)}
        </span>
        <span className="col-start-1 row-start-1">{matchedCount ?? 0}</span>
      </span>
      問
    </p>
  );
}
