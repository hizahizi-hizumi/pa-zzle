import {
  type RandomProblemStatus,
  randomProblemStatuses,
} from "@/features/random-play/random-problem-settings";
import { SettingsBoard } from "@/features/settings/SettingsBoard";
import type { SettingsPlacement } from "@/features/settings/settings-panel";
import { ZukanPieceSwatch } from "@/features/zukan/ui/ZukanPieceSwatch";
import {
  getZukanProblemStatusColorClassName,
  zukanProblemStatusLabels,
} from "@/features/zukan/ui/zukan-problem-status-appearance";

type RandomProblemStatusChecklistProps = {
  placement: SettingsPlacement;
  selected: readonly RandomProblemStatus[];
  onChange: (statuses: readonly RandomProblemStatus[]) => void;
};

const statusGroups: readonly {
  title: string;
  statuses: readonly { status: RandomProblemStatus; scoreRange?: string }[];
}[] = [
  {
    title: "クリア済み",
    statuses: [
      { status: "perfect", scoreRange: "100点" },
      { status: "great", scoreRange: "90〜99点" },
      { status: "good", scoreRange: "80〜89点" },
      { status: "clear", scoreRange: "80点未満" },
    ],
  },
  {
    title: "プレイ状況",
    statuses: [{ status: "attempted" }, { status: "untouched" }],
  },
];

export function RandomProblemStatusChecklist({
  placement,
  selected,
  onChange,
}: RandomProblemStatusChecklistProps) {
  function toggleStatus(status: RandomProblemStatus, checked: boolean): void {
    onChange(
      checked
        ? randomProblemStatuses.filter(
            (item) => item === status || selected.includes(item),
          )
        : selected.filter((item) => item !== status),
    );
  }

  return (
    <div role="group" aria-label="出題対象" className="grid gap-3">
      {statusGroups.map(({ title, statuses }) => (
        <div key={title} className="grid gap-1">
          <p className="text-xs text-muted-foreground">{title}</p>
          <SettingsBoard placement={placement}>
            <div
              className={`divide-y divide-border ${placement === "wall" ? "" : "overflow-hidden rounded-md border border-border"}`}
            >
              {statuses.map(({ status, scoreRange }) => {
                const checked = selected.includes(status);
                return (
                  <label
                    key={status}
                    className={`flex min-h-12 cursor-pointer items-center gap-3 ${placement === "wall" ? "px-4" : "px-3"} py-2 hover:bg-accent/50 focus-within:ring-2 focus-within:ring-inset focus-within:ring-ring`}
                  >
                    <input
                      type="checkbox"
                      className="size-4 shrink-0 accent-foreground"
                      checked={checked}
                      disabled={checked && selected.length === 1}
                      onChange={(event) =>
                        toggleStatus(status, event.target.checked)
                      }
                    />
                    <span className="flex min-w-0 flex-1 items-center gap-2 text-supporting font-medium">
                      <span
                        aria-hidden="true"
                        className={`size-4 shrink-0 ${getZukanProblemStatusColorClassName(status)}`}
                      >
                        <ZukanPieceSwatch status={status} />
                      </span>
                      {zukanProblemStatusLabels[status]}
                    </span>
                    {scoreRange && (
                      <span className="text-xs text-muted-foreground">
                        {scoreRange}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </SettingsBoard>
        </div>
      ))}
    </div>
  );
}
