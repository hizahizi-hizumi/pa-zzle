import { type MouseEvent, type ReactNode, useState } from "react";

import { ToggleGroupItem } from "@/components/ui/toggle-group";

type ZukanFilterOptionProps = {
  value: string;
  label: string;
  /** 並びの前に付く見出しと合わせて読む短い `label` のとき、単独で分かる名前。 */
  accessibleName?: string;
  sample?: ReactNode;
  isSelected: boolean;
  count: number;
  unfilteredCount: number;
};

export function ZukanFilterOption({
  value,
  label,
  accessibleName = label,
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
      aria-label={`${accessibleName}、${count}問`}
      // 押して外した選択肢の数が0になっても、フォーカスを見失わないよう、フォーカスがある間は押せない姿にするだけで押しても何もしない。フォーカスが離れたら押せなくする。
      disabled={isUnavailable && !isFocused}
      aria-disabled={isUnavailable || undefined}
      onClick={ignoreUnavailablePress}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
    >
      {sample}
      <span className="inline-flex items-baseline gap-1.5 tabular-nums">
        {label}
        {/* 選んでも中身を足し引きせず、数には取りうる最大の桁の場所を取っておき、選んでも数が変わってもボタンの幅を変えない。 */}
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
