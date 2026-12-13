type PlayMetricProps = {
  label: string;
  value: string;
  reservedDigits?: number;
};

export function PlayMetric({ label, value, reservedDigits }: PlayMetricProps) {
  return (
    <span className="flex items-baseline gap-1 whitespace-nowrap">
      <span>{label}</span>
      { }
      <span
        className="text-left font-ui font-medium tabular-nums text-foreground/80"
        style={
          reservedDigits === undefined
            ? undefined
            : { minWidth: `${reservedDigits}ch` }
        }
      >
        {value}
      </span>
    </span>
  );
}
