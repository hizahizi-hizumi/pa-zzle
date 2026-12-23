import type { Make24Operator } from "@/games/make-24/puzzle/operator";
import {
  liftedShadow,
  restingShadow,
  tableColors,
} from "@/games/make-24/ui/worlds/world-f/table-colors";

const symbolPaths: Record<Make24Operator, string> = {
  add: "M50 27V73M27 50H73",
  subtract: "M27 50H73",
  multiply: "M34 34L66 66M66 34L34 66",
  divide: "M27 50H73M50 31V31.1M50 68.9V69",
};

const SPOT_COUNT = 6;
const SPOT_RADIUS = 42.5;
const spotPitch = (Math.PI * 2 * SPOT_RADIUS) / SPOT_COUNT;

/** 真上から見たチップ。選ぶと、面と縁の色が入れ替わる。 */
export function OperatorChip({
  operator,
  chosen,
}: {
  /** 省くと、記号のチップの下に重なったチップになる。 */
  operator?: Make24Operator;
  chosen: boolean;
}) {
  const { pen, paper, goldBright, underPaper, underPen } = tableColors;
  const face = operator ? paper : underPaper;
  const body = chosen ? pen : face;
  const spots = chosen ? goldBright : operator ? pen : underPen;
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className="block size-full">
      <circle cx="50" cy="50" r="50" fill={body} />
      <circle
        cx="50"
        cy="50"
        r={SPOT_RADIUS}
        fill="none"
        stroke={spots}
        strokeWidth="9"
        strokeDasharray={`${spotPitch * 0.4} ${spotPitch * 0.6}`}
        strokeDashoffset={spotPitch * 0.2}
      />
      <circle
        cx="50"
        cy="50"
        r="48"
        fill="none"
        stroke={chosen ? goldBright : face}
        strokeWidth="4"
      />
      {operator && (
        <path
          d={symbolPaths[operator]}
          fill="none"
          stroke={chosen ? paper : pen}
          strokeWidth="10.5"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

const chipClass =
  "absolute top-1/2 size-[15.2cqw] -translate-y-1/2 rounded-full";

type ChipSpreadProps = {
  operator: Make24Operator;
  chosen: boolean;
  /** 押せない間は、布に伏せたように影を消す。 */
  flat: boolean;
};

/** 同じ記号のチップを3枚、横へ少し崩して置いた山。親の幅いっぱいに広がる。 */
export function ChipSpread({ operator, chosen, flat }: ChipSpreadProps) {
  // 札の切れ目と同じ細い線で、重なったチップの境目を見せる。
  const edge = `0 0 0 0.3cqw ${tableColors.paperFold}`;
  const boxShadow = flat ? edge : `${edge}, ${restingShadow}`;
  return (
    <>
      <span className={`${chipClass} left-0`} style={{ boxShadow }}>
        <OperatorChip chosen={false} />
      </span>
      <span className={`${chipClass} right-0`} style={{ boxShadow }}>
        <OperatorChip chosen={false} />
      </span>
      <span
        className={`${chipClass} left-1/2 -translate-x-1/2 transition-[margin,box-shadow] duration-100 motion-reduce:transition-none`}
        style={{
          marginTop: chosen ? "-1cqw" : 0,
          boxShadow: chosen ? liftedShadow : boxShadow,
        }}
      >
        <OperatorChip operator={operator} chosen={chosen} />
      </span>
    </>
  );
}
