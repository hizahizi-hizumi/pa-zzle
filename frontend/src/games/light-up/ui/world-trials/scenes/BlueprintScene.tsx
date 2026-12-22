import type {
  SceneBeam,
  SceneModel,
} from "@/games/light-up/ui/world-trials/scene-model";
import {
  SceneBeams,
  SceneBlob,
  SceneBlobSeams,
  SceneClues,
  SceneCovers,
  SceneGrid,
  SceneMarks,
  ScenePieces,
} from "@/games/light-up/ui/world-trials/scene-parts";

const HALF = 32;

/** カメラの視界の縁。四方へ、突き当たりまで引く。 */
function describeSight({ x, y, up, down, left, right }: SceneBeam): string {
  return [
    y - up > 60
      ? `M${x - HALF} ${y - HALF}V${up + 10}H${x + HALF}V${y - HALF}`
      : "",
    down - y > 60
      ? `M${x - HALF} ${y + HALF}V${down - 10}H${x + HALF}V${y + HALF}`
      : "",
    x - left > 60
      ? `M${x - HALF} ${y - HALF}H${left + 10}V${y + HALF}H${x - HALF}`
      : "",
    right - x > 60
      ? `M${x + HALF} ${y - HALF}H${right - 10}V${y + HALF}H${x + HALF}`
      : "",
  ].join("");
}

const line = "#f2f8ff";

export function BlueprintScene({ model }: { model: SceneModel }) {
  return (
    <>
      <rect width={model.extent} height={model.extent} fill="#b4d9f6" />
      <SceneCovers model={model} fill="#1f5ca8" />
      <SceneGrid model={model} stroke="rgb(255 255 255 / 0.3)" width={1.5} />
      <SceneBeams
        model={model}
        render={(beam) => (
          <path
            d={describeSight(beam)}
            fill="rgb(255 255 255 / 0.35)"
            opacity={model.complete ? 0 : 1}
            className="transition-opacity duration-500 motion-reduce:transition-none"
          />
        )}
      />
      <SceneBlob model={model} inset={-3} radius={2} fill={line} />
      <SceneBlob model={model} inset={4} radius={0} fill="#0f2f5f" />
      <SceneBlobSeams
        model={model}
        inset={14}
        width={2.5}
        stroke="rgb(190 220 255 / 0.4)"
      />
      <rect
        x={2}
        y={2}
        width={model.extent - 4}
        height={model.extent - 4}
        fill="none"
        stroke={line}
        strokeWidth={5}
      />
      <SceneClues
        model={model}
        fill={line}
        over="#ff8078"
        fontFamily="ui-monospace, Menlo, monospace"
        fontSize={56}
      />
      <SceneMarks
        model={model}
        render={({ view }) => (
          <path
            d="M39 39 61 61M61 39 39 61"
            stroke={view.lit ? "#1f5ca8" : "#bcdcff"}
            strokeWidth={6}
            strokeLinecap="round"
          />
        )}
      />
      <ScenePieces
        model={model}
        render={(conflicting) => {
          const ink = conflicting ? "#e5383b" : "#0f2f5f";
          return (
            <>
              <path
                d="M50 8 60 24H40ZM50 92 60 76H40ZM8 50 24 40V60ZM92 50 76 40V60Z"
                fill={ink}
              />
              <circle cx={50} cy={50} r={29} fill={line} />
              <circle cx={50} cy={50} r={23} fill={ink} />
              <circle
                cx={50}
                cy={50}
                r={11}
                fill={model.complete ? "#6fe0a0" : "#8fd0ff"}
              />
              <circle cx={45} cy={45} r={4} fill="#fff" />
            </>
          );
        }}
      />
    </>
  );
}
