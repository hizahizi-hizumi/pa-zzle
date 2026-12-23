import type { SVGProps } from "react";
import type { ShuttleParkingColor } from "@/games/shuttle-parking/puzzle/lot";
import { STANDING_PERSON } from "@/games/shuttle-parking/ui/board/person-dimensions";
import { ShuttleParkingPersonHead } from "@/games/shuttle-parking/ui/board/ShuttleParkingPersonHead";
import { shuttleParkingColorPaints } from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";

type ShuttleParkingPersonProps = Pick<
  SVGProps<SVGSVGElement>,
  "className" | "x" | "y" | "width" | "height"
> & {
  color: ShuttleParkingColor;
};

/** 立っている人形。服の色が、乗る車の色を表す。 */
export function ShuttleParkingPerson({
  color,
  ...placement
}: ShuttleParkingPersonProps) {
  return (
    <svg
      viewBox={`0 0 ${STANDING_PERSON.width} ${STANDING_PERSON.height}`}
      aria-hidden="true"
      {...placement}
    >
      <path
        d="M2 36V28Q2 17 14 17T26 28V36Q26 40 22 40H6Q2 40 2 36Z"
        fill={shuttleParkingColorPaints[color].body}
      />
      <g
        transform={`translate(${STANDING_PERSON.width / 2} ${STANDING_PERSON.headY})`}
      >
        <ShuttleParkingPersonHead />
      </g>
    </svg>
  );
}
