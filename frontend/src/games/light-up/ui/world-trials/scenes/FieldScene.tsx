import type {
  SceneBeam,
  SceneModel,
} from "@/games/light-up/ui/world-trials/scene-model";
import {
  SceneBeams,
  SceneBlackBase,
  SceneBlob,
  SceneBlobSeams,
  SceneClues,
  SceneCovers,
  SceneGrid,
  SceneMarks,
  ScenePieces,
} from "@/games/light-up/ui/world-trials/scene-parts";

/** 水の筋。突き当たりまで届き、すぐ隣が壁の向きには出さない。 */
function describeJet({ x, y, up, down, left, right }: SceneBeam): string {
  return [
    y - up > 60 ? `M${x} ${y}V${up + 12}` : "",
    down - y > 60 ? `M${x} ${y}V${down - 12}` : "",
    x - left > 60 ? `M${x} ${y}H${left + 12}` : "",
    right - x > 60 ? `M${x} ${y}H${right - 12}` : "",
  ].join("");
}

const petals = ["#fff", "#ffd84d", "#ff9fb8"];

export function FieldScene({ model }: { model: SceneModel }) {
  const plants = model.white.filter(({ view }) => view.placement !== "bulb");
  return (
    <>
      <rect width={model.extent} height={model.extent} fill="#a3dc7e" />
      {plants.map(({ index, x, y, row, column }) => (
        <g key={index} transform={`translate(${x} ${y})`}>
          <ellipse
            cx={34}
            cy={74}
            rx={15}
            ry={8}
            fill="#4f9f45"
            transform="rotate(28 34 74)"
          />
          <ellipse
            cx={66}
            cy={74}
            rx={15}
            ry={8}
            fill="#4f9f45"
            transform="rotate(-28 66 74)"
          />
          {model.complete && (
            <g className="zoom-in-50 origin-center animate-in duration-300 [transform-box:fill-box] motion-reduce:animate-none">
              <path
                d="M50 22a13 13 0 0 1 13 13 13 13 0 0 1 0 26 13 13 0 0 1-26 0 13 13 0 0 1 0-26A13 13 0 0 1 50 22Z"
                fill={petals[(row + column * 2) % petals.length]}
              />
              <circle cx={50} cy={48} r={8} fill="#f08a24" />
            </g>
          )}
        </g>
      ))}
      <SceneCovers model={model} fill="#7d4c2b" />
      <SceneGrid model={model} stroke="rgb(40 22 5 / 0.2)" width={3} />
      <SceneBlackBase model={model} fill="#7d4c2b" />
      <SceneBeams
        model={model}
        render={(beam) => (
          <path
            d={describeJet(beam)}
            stroke="#c9f0ff"
            strokeWidth={11}
            strokeLinecap="round"
            fill="none"
            opacity={model.complete ? 0 : 0.85}
            className="transition-opacity duration-500 motion-reduce:transition-none"
          />
        )}
      />
      <SceneBlob model={model} inset={3} radius={28} fill="#565963" />
      <SceneBlob model={model} inset={8} radius={24} fill="#c9ccd4" dy={-3} />
      <SceneBlobSeams model={model} inset={20} stroke="#9a9da8" />
      <SceneClues model={model} fill="#26282f" over="#cf1318" dy={-3} />
      <SceneMarks
        model={model}
        render={({ view }) => (
          <circle
            cx={50}
            cy={50}
            r={10}
            fill={view.lit ? "#2f6b2c" : "#edd0a6"}
          />
        )}
      />
      <ScenePieces
        model={model}
        render={(conflicting) => {
          const ink = conflicting ? "#e5383b" : "#1f6fc4";
          return (
            <>
              <circle cx={50} cy={50} r={34} fill="#e6f8ff" />
              <path
                d="M50 24V76M24 50H76"
                stroke={ink}
                strokeWidth={14}
                strokeLinecap="round"
              />
              <circle cx={50} cy={50} r={17} fill={ink} />
              <circle cx={50} cy={50} r={7} fill="#fff" />
            </>
          );
        }}
      />
    </>
  );
}
