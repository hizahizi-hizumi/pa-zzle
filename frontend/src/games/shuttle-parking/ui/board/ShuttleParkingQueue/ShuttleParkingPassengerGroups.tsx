import type { ShuttleParkingColor } from "@/games/shuttle-parking/puzzle/lot";
import { ShuttleParkingPerson } from "@/games/shuttle-parking/ui/board/ShuttleParkingPerson";
import { cn } from "@/lib/utils";

export type ShuttleParkingPassengerGroup = {
  color: ShuttleParkingColor;
  start: number;
  length: number;
};

const personClassNames = {
  regular: "h-4.75 w-3.25 sm:h-7 sm:w-5",
  small: "h-3.5 w-2.5 min-[22.5rem]:h-4.75 min-[22.5rem]:w-3.25 sm:h-7 sm:w-5",
} as const;

type ShuttleParkingPassengerGroupsProps = {
  groups: readonly ShuttleParkingPassengerGroup[];
  boardedCount: number;
  /** `small` は、幅の狭い端末でだけ人を小さくする。 */
  personSize: keyof typeof personClassNames;
};

/** 人数を数えやすいよう、同じ色が続くまとまりを行の途中で折り返さない。 */
export function ShuttleParkingPassengerGroups({
  groups,
  boardedCount,
  personSize,
}: ShuttleParkingPassengerGroupsProps) {
  return (
    <div className="flex flex-wrap gap-x-1 gap-y-0.5 sm:gap-x-1.5">
      {groups.map((group) => (
        <div key={group.start} data-passenger-group="" className="flex">
          {Array.from({ length: group.length }, (_, offset) => {
            const index = group.start + offset;
            return (
              <span
                key={index}
                data-passenger={index}
                className={cn(
                  "relative block",
                  personClassNames[personSize],
                  index < boardedCount && "invisible",
                )}
              >
                <ShuttleParkingPerson
                  color={group.color}
                  className="block size-full"
                />
                {index === boardedCount ? (
                  // 次に乗る人の足元に引く。行の間に収め、列の高さを変えない。
                  <span
                    data-next-passenger=""
                    className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-foreground"
                  />
                ) : null}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}
