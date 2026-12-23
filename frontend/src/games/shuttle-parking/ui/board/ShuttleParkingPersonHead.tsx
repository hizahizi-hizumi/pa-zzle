import { PERSON_HEAD_RADIUS } from "@/games/shuttle-parking/ui/board/person-dimensions";

const SKIN = "#ffdcb8";
const HAIR = "#5b3d2b";
const EYE = "#3b2a20";

/** 原点を中心に描く。 */
export function ShuttleParkingPersonHead() {
  return (
    <>
      <circle r={PERSON_HEAD_RADIUS} fill={SKIN} />
      <path
        d="M-10 0.5A10 10 0 0 1 10 0.5Q7.5 -4.5 1.5 -5Q-5 -4.5 -10 0.5Z"
        fill={HAIR}
      />
      <circle cx="-3.6" cy="2.4" r="1.4" fill={EYE} />
      <circle cx="3.6" cy="2.4" r="1.4" fill={EYE} />
    </>
  );
}
