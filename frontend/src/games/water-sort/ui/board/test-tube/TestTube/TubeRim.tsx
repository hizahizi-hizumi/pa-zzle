import {
  TUBE_RIM_HEIGHT,
  type TubeGeometry,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

type TubeRimProps = {
  geometry: TubeGeometry;
  className?: string;
};

const RIM_CORNER_RADIUS = 2;

export function TubeRim({ geometry, className }: TubeRimProps) {
  return (
    <rect
      width={geometry.width}
      height={TUBE_RIM_HEIGHT}
      rx={RIM_CORNER_RADIUS}
      className={className}
    />
  );
}
