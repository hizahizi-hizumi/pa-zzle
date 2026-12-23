import type { WallWorld } from "@/games/nurikabe/ui/prototype/wall-worlds";
import { cn } from "@/lib/utils";

const RED = "#a82a12";
const looks: Record<
  Exclude<WallWorld, "yard">,
  { shape: "none" | "tag" | "plate"; open: string; closed: string }
> = {
  plaster: { shape: "none", open: "#fff6e4", closed: "#5a2c08" },
  rooms: { shape: "tag", open: "#3a2c1c", closed: "#3a2c1c" },
  kura: { shape: "none", open: "#ffffff", closed: "#ffffff" },
  paint: { shape: "plate", open: "#1c3f57", closed: "#1c3f57" },
};

export function WallClue({
  world,
  clue,
  violating,
  closed,
}: {
  world: Exclude<WallWorld, "yard">;
  clue: number;
  violating: boolean;
  closed: boolean;
}) {
  const { shape, open, closed: closedColor } = looks[world];
  const color = closed ? closedColor : open;
  return (
    <span className="relative flex size-full items-center justify-center">
      {shape === "none" ? (
        violating ? (
          <span
            className="absolute inset-[12%] rounded-full"
            style={{ background: RED }}
          />
        ) : null
      ) : (
        <span
          className={cn(
            "absolute inset-[18%]",
            shape === "tag" ? "rounded-[14%]" : "rounded-full",
          )}
          style={{
            background: violating ? RED : "#fffdf6",
            boxShadow: `0 0 0 1.5px ${violating ? RED : shape === "tag" ? "#8a6a3c" : "#1c3f57"}`,
          }}
        />
      )}
      <span
        className={cn(
          "relative font-bold tabular-nums leading-none",
          clue > 9 && "text-[0.82em]",
        )}
        style={{
          color: violating ? "#fff" : color,
          fontSize: shape === "none" ? "1.12em" : undefined,
        }}
      >
        {clue}
      </span>
    </span>
  );
}
