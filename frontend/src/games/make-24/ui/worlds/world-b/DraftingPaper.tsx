import { watchColors } from "@/games/make-24/ui/worlds/world-b/watch-colors";

/** 作業机に敷いた製図用紙。 */
export function DraftingPaper() {
  const line = `color-mix(in srgb, ${watchColors.draftLine} 15%, transparent)`;
  return (
    <div
      className="size-full"
      style={{
        backgroundImage: `linear-gradient(${line} 1px, transparent 1px), linear-gradient(90deg, ${line} 1px, transparent 1px)`,
        backgroundSize: "24px 24px",
        backgroundPosition: "center 12px",
      }}
    />
  );
}
