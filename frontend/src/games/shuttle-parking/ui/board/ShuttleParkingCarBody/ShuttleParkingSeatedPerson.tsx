import type { ShuttleParkingColor } from "@/games/shuttle-parking/puzzle/lot";
import { SEATED_PERSON_HEAD_Y } from "@/games/shuttle-parking/ui/board/person-dimensions";
import { ShuttleParkingPersonHead } from "@/games/shuttle-parking/ui/board/ShuttleParkingPersonHead";
import { shuttleParkingColorPaints } from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";

type ShuttleParkingSeatedPersonProps = {
  color: ShuttleParkingColor;
};

/** 原点を中心に、半径10の席に収まる、車に乗った姿。 */
export function ShuttleParkingSeatedPerson({
  color,
}: ShuttleParkingSeatedPersonProps) {
  return (
    <>
      <path
        d="M-10 9Q-10 2 0 2T10 9Q6 12.5 0 12.5T-10 9Z"
        fill={shuttleParkingColorPaints[color].light}
      />
      <g transform={`translate(0 ${SEATED_PERSON_HEAD_Y})`}>
        <ShuttleParkingPersonHead />
      </g>
    </>
  );
}
