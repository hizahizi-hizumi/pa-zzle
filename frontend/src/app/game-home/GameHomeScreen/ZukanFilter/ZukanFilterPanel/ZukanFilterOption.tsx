import { type MouseEvent, type ReactNode, useState } from "react";

import { ToggleGroupItem } from "@/components/ui/toggle-group";

type ZukanFilterOptionProps = {
  value: string;
  label: string;
  sample?: ReactNode;
  isSelected: boolean;
  count: number;
  unfilteredCount: number;
};

export function ZukanFilterOption({
  value,
  label,
  sample,
  isSelected,
  count,
  unfilteredCount,
}: ZukanFilterOptionProps) {
  const [isFocused, setIsFocused] = useState(false);
  const isUnavailable = count === 0 && !isSelected;

  function ignoreUnavailablePress(event: MouseEvent<HTMLButtonElement>) {
    if (isUnavailable) {
      event.preventDefault();
    }
  }

  return (
    <ToggleGroupItem
      value={value}
      aria-label={`${label}、${count}問`}
      disabled={isUnavailable && !isFocused}
      aria-disabled={isUnavailable || undefined}
      onClick={ignoreUnavailablePress}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
    >
      {sample}
      <span className="inline-flex items-baseline gap-1.5 tabular-nums">
        {label}
        { }
        <span className="inline-grid text-meta text-muted-foreground">
          <span
            aria-hidden="true"
            className="invisible col-start-1 row-start-1"
          >
            {"0".repeat(String(unfilteredCount).length)}
          </span>
          <span className="col-start-1 row-start-1">{count}</span>
        </span>
      </span>
    </ToggleGroupItem>
  );
}
