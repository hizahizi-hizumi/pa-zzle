import type { ShuttleParkingColor } from "@/games/shuttle-parking/puzzle/lot";
import { PERSON_SIZE } from "@/games/shuttle-parking/ui/board/person-dimensions";
import type { QueueLayout } from "@/games/shuttle-parking/ui/board/queue-layout";
import { ShuttleParkingPersonShape } from "@/games/shuttle-parking/ui/board/ShuttleParkingPersonShape";
import { shuttleParkingColorPaints } from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";

export type ShuttleParkingPassengerGroup = {
  color: ShuttleParkingColor;
  start: number;
  length: number;
};

type ShuttleParkingPassengerGroupsProps = {
  layout: QueueLayout<ShuttleParkingPassengerGroup>;
  boardedCount: number;
};

/** 列の幅を1とする。 */
const NEXT_PASSENGER_MARK = { gap: 1.6 / 345, height: 2.4 / 345 } as const;
/** 人が小さく行が詰まった列でも、下の行の人に印が触れないよう、行の間のうち印とその上の間に使う割合。 */
const NEXT_PASSENGER_MARK_ROOM_RATIOS = { gap: 0.25, height: 0.42 } as const;

function toQueueWidthUnit(ratio: number): string {
  return `${ratio * 100}cqw`;
}

export function ShuttleParkingPassengerGroups({
  layout: { personWidth, groupGap, rowPitch, rows },
  boardedCount,
}: ShuttleParkingPassengerGroupsProps) {
  const personHeight = (personWidth * PERSON_SIZE.height) / PERSON_SIZE.width;
  const rowGap = rowPitch - personHeight;
  const unitsPerQueueWidth = PERSON_SIZE.width / personWidth;
  const markGap =
    Math.min(
      NEXT_PASSENGER_MARK.gap,
      rowGap * NEXT_PASSENGER_MARK_ROOM_RATIOS.gap,
    ) * unitsPerQueueWidth;
  const markHeight =
    Math.min(
      NEXT_PASSENGER_MARK.height,
      rowGap * NEXT_PASSENGER_MARK_ROOM_RATIOS.height,
    ) * unitsPerQueueWidth;
  return rows.map((groups) => (
    <div
      key={groups[0]?.start}
      className="flex"
      style={{
        height: toQueueWidthUnit(rowPitch),
        columnGap: toQueueWidthUnit(groupGap),
      }}
    >
      {groups.map((group) => (
        // 1人ずつ別の要素にすると、位置が画素に丸められて人と人の間が揃わないので、まとまりを1つの絵にする。
        <svg
          key={group.start}
          data-passenger-group=""
          aria-hidden="true"
          viewBox={`0 0 ${group.length * PERSON_SIZE.width} ${PERSON_SIZE.height}`}
          className="block shrink-0 overflow-visible"
          style={{
            width: toQueueWidthUnit(group.length * personWidth),
            height: toQueueWidthUnit(personHeight),
          }}
        >
          {Array.from({ length: group.length }, (_, offset) => {
            const index = group.start + offset;
            const { body } = shuttleParkingColorPaints[group.color];
            return (
              <g
                key={index}
                data-passenger={index}
                transform={`translate(${PERSON_SIZE.width * (offset + 0.5)} ${PERSON_SIZE.height})`}
                className={index < boardedCount ? "invisible" : undefined}
              >
                <rect
                  x={-PERSON_SIZE.width / 2}
                  y={-PERSON_SIZE.height}
                  {...PERSON_SIZE}
                  fill="none"
                />
                <ShuttleParkingPersonShape fill={body} />
                {index === boardedCount ? (
                  // 次に乗る人の足元に引く。行の間に収め、列の高さを変えない。
                  <rect
                    data-next-passenger=""
                    x={-PERSON_SIZE.width * 0.44}
                    y={markGap}
                    width={PERSON_SIZE.width * 0.88}
                    height={markHeight}
                    className="fill-play-given"
                  />
                ) : null}
              </g>
            );
          })}
        </svg>
      ))}
    </div>
  ));
}
