export type TentTone = "normal" | "violated";

type TentShapeProps = {
  tone: TentTone;
};

const CLOTH_PATH = "M0-13.5L18 16.5H-18z";
const DOOR_PATH = "M0 1L-6.8 16.5H6.8z";

/** マスの中心を原点に、一辺 `CAMP_ICON_CELL_SPAN` のマスに描くテント。 */
export function TentShape({ tone }: TentShapeProps) {
  return (
    <g data-tent-cloth="" style={{ transformOrigin: "0px 16.5px" }}>
      <path
        d="M-3.6-18.4L0-12.2L3.6-18.4"
        strokeWidth={2.4}
        strokeLinecap="round"
        className={
          tone === "normal"
            ? "fill-none stroke-play-own"
            : "fill-none stroke-play-touch"
        }
      />
      {tone === "normal" ? (
        <>
          <path
            d={CLOTH_PATH}
            strokeWidth={2.2}
            strokeLinejoin="round"
            className="fill-play-touch stroke-play-own"
          />
          <path d={DOOR_PATH} className="fill-play-own" />
        </>
      ) : (
        <path
          d={`${CLOTH_PATH}${DOOR_PATH}`}
          fillRule="evenodd"
          className="fill-play-touch"
        />
      )}
    </g>
  );
}
