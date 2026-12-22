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

const NEAR = 9;
const FAR = 40;

/** 光の帯。突き当たりまで広がり、すぐ隣が壁の向きには出さない。 */
function describeBeam({ x, y, up, down, left, right }: SceneBeam): string {
  return [
    y - up > 60
      ? `M${x - NEAR} ${y}L${x - FAR} ${up}H${x + FAR}L${x + NEAR} ${y}Z`
      : "",
    down - y > 60
      ? `M${x - NEAR} ${y}L${x - FAR} ${down}H${x + FAR}L${x + NEAR} ${y}Z`
      : "",
    x - left > 60
      ? `M${x} ${y - NEAR}L${left} ${y - FAR}V${y + FAR}L${x} ${y + NEAR}Z`
      : "",
    right - x > 60
      ? `M${x} ${y - NEAR}L${right} ${y - FAR}V${y + FAR}L${x} ${y + NEAR}Z`
      : "",
  ].join("");
}

export function LighthouseScene({ model }: { model: SceneModel }) {
  const open = model.white.filter(({ view }) => view.placement !== "bulb");
  const boatCount = Math.ceil(model.size / 2);
  const boats = Array.from(
    { length: boatCount },
    (_, i) => open[Math.floor(((i + 0.5) * open.length) / boatCount)],
  ).filter((cell) => cell !== undefined);
  return (
    <>
      <rect width={model.extent} height={model.extent} fill="#7cc6c4" />
      <SceneCovers model={model} fill="#1f4270" />
      <SceneGrid model={model} stroke="rgb(255 255 255 / 0.13)" />
      <SceneBlackBase model={model} fill="#1f4270" />
      <SceneBeams
        model={model}
        render={(beam) => (
          <path
            d={describeBeam(beam)}
            fill="#fff6c4"
            opacity={model.complete ? 0 : 0.45}
            className="transition-opacity duration-500 motion-reduce:transition-none"
          />
        )}
      />
      <SceneBlob model={model} inset={2} radius={24} fill="#0b1c34" />
      <SceneBlob model={model} inset={8} radius={20} fill="#d8bd86" />
      <SceneBlobSeams model={model} inset={20} stroke="#a88a52" />
      <SceneClues
        model={model}
        fill="#2a2416"
        over="#d3161b"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontSize={62}
      />
      <SceneMarks
        model={model}
        render={({ view }) => (
          <circle
            cx={50}
            cy={50}
            r={10}
            fill={view.lit ? "#1d4a63" : "#8fb2d6"}
          />
        )}
      />
      {model.complete &&
        boats.map(({ index, x, y }) => (
          <g
            key={index}
            transform={`translate(${x} ${y})`}
            className="fade-in animate-in duration-500 motion-reduce:animate-none"
          >
            <path d="M20 62H80L68 80H32Z" fill="#17345a" />
            <path d="M48 20V58H22Z" fill="#fff" />
            <path d="M53 28V58H76Z" fill="#ffd97a" />
          </g>
        ))}
      <ScenePieces
        model={model}
        render={(conflicting) => (
          <>
            <circle
              cx={50}
              cy={27}
              r={25}
              fill={conflicting ? "#ff8a80" : "#fff6b8"}
            />
            <ellipse cx={50} cy={86} rx={34} ry={10} fill="#0b1c34" />
            <path
              d="M33 86 40 38H60L67 86Z"
              fill={conflicting ? "#e5383b" : "#fffdf6"}
            />
            <path
              d="M37.3 57 38.9 46H61.1L62.7 57ZM34.2 78 35.8 67H64.2L65.8 78Z"
              fill={conflicting ? "#8f1518" : "#1c3f6e"}
            />
            <rect x={35} y={33} width={30} height={6} rx={2} fill="#1c3f6e" />
            <rect
              x={41}
              y={19}
              width={18}
              height={14}
              fill={conflicting ? "#e5383b" : "#ffc02e"}
            />
            <path d="M37 20 50 8 63 20Z" fill="#1c3f6e" />
          </>
        )}
      />
    </>
  );
}
