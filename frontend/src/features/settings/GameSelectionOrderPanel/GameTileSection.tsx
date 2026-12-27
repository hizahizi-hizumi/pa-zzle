import type { ReactNode } from "react";
import { SettingsBoard } from "@/features/settings/SettingsBoard";
import type { SettingsPlacement } from "@/features/settings/settings-panel";

type GameTileSectionProps = {
  placement: SettingsPlacement;
  title: string;
  listLabel: string;
  count: number;
  action?: ReactNode;
  children: ReactNode;
};

export function GameTileSection({
  placement,
  title,
  listLabel,
  count,
  action,
  children,
}: GameTileSectionProps) {
  return (
    <section className="grid gap-2">
      <div className="flex min-h-8 items-center gap-2">
        <h2 className="text-heading">{title}</h2>
        <span className="flex-1 text-supporting text-muted-foreground">
          {count}件
        </span>
        {action}
      </div>
      <SettingsBoard placement={placement}>
        <div
          role="list"
          aria-label={listLabel}
          className="grid grid-cols-[repeat(auto-fill,minmax(--spacing(15),1fr))] gap-x-1 gap-y-8 pt-6 pr-4 pb-4 pl-2 sm:grid-cols-[repeat(auto-fill,minmax(--spacing(22),1fr))]"
        >
          {children}
        </div>
      </SettingsBoard>
    </section>
  );
}
