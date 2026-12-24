import {
  TentShape,
  type TentTone,
} from "@/games/tents/ui/board/TentsBoard/TentShape";

type TentIconProps = {
  tone: Exclude<TentTone, "lit">;
};

export function TentIcon({ tone }: TentIconProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      className="size-full overflow-visible"
    >
      <TentShape tone={tone} />
    </svg>
  );
}
