import type { SVGProps } from "react";
import type { ShuttleParkingColor } from "@/games/shuttle-parking/puzzle/lot";
import { PERSON_SIZE } from "@/games/shuttle-parking/ui/board/person-dimensions";
import { ShuttleParkingPersonShape } from "@/games/shuttle-parking/ui/board/ShuttleParkingPersonShape";
import { shuttleParkingColorPaints } from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";

type ShuttleParkingPersonProps = Pick<
  SVGProps<SVGSVGElement>,
  "className" | "x" | "y" | "width" | "height"
> & {
  color: ShuttleParkingColor;
};

export function ShuttleParkingPerson({
  color,
  ...placement
}: ShuttleParkingPersonProps) {
  const { width, height } = PERSON_SIZE;
  return (
    <svg
      viewBox={`${-width / 2} ${-height} ${width} ${height}`}
      aria-hidden="true"
      {...placement}
    >
      <ShuttleParkingPersonShape fill={shuttleParkingColorPaints[color].body} />
    </svg>
  );
}
