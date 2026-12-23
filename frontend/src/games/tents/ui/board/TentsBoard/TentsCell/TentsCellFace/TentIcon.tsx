import { TentShape, type TentTone } from "@/games/tents/ui/board/TentShape";

type TentIconProps = {
  tone: TentTone;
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
