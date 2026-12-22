import {
  isExactClue,
  type SceneModel,
} from "@/games/light-up/ui/world-trials/scene-model";
import {
  noticeDelayClassName,
  SceneBlackBase,
  SceneClues,
  SceneCovers,
  SceneGrid,
  SceneMarks,
  ScenePieces,
} from "@/games/light-up/ui/world-trials/scene-parts";
import { cn } from "@/lib/utils";

export function SnowTownScene({ model }: { model: SceneModel }) {
  return (
    <>
      <rect width={model.extent} height={model.extent} fill="#ffe7ad" />
      <SceneGrid model={model} stroke="rgb(140 95 20 / 0.2)" />
      <SceneBlackBase model={model} fill="#5b6ca3" />
      <SceneCovers model={model} fill="#5b6ca3" />
      <SceneGrid model={model} stroke="rgb(255 255 255 / 0.22)" />
      {model.black.map((cell) => {
        const { index, x, y } = cell;
        const awake = model.complete || isExactClue(cell);
        const window = awake ? "#ffcf5c" : "#1d2036";
        return (
          <g key={index} transform={`translate(${x} ${y})`}>
            <rect x={6} y={58} width={88} height={38} fill="#2b2a45" />

            <path
              d="M16 76H30V89H16ZM43 76H57V89H43ZM70 76H84V89H70Z"
              fill={window}
              className={cn(isExactClue(cell) && noticeDelayClassName)}
            />
            <path d="M2 70 12 8H88L98 70Z" fill="#4b3a5e" />
            <path d="M10.5 17 12 8H88L89.5 17Z" fill="#f7f9ff" />
            <rect x={70} y={1} width={12} height={16} fill="#2b2a45" />
            <rect x={68} y={-2} width={16} height={5} rx={2} fill="#f7f9ff" />
          </g>
        );
      })}
      <SceneClues
        model={model}
        fill="#fff"
        over="#ff7a70"
        fontSize={52}
        dy={-7}
      />
      <SceneMarks
        model={model}
        render={({ view }) => (
          <circle
            cx={50}
            cy={50}
            r={10}
            fill={view.lit ? "#80601f" : "#eaf0ff"}
          />
        )}
      />
      <ScenePieces
        model={model}
        render={(conflicting) => (
          <>
            <circle
              cx={50}
              cy={36}
              r={33}
              fill={conflicting ? "#ffc4bd" : "#fffbe8"}
            />
            <ellipse cx={50} cy={90} rx={20} ry={6} fill="#fff" />
            <path d="M46.500 88V50H53.500V88ZM42 90V82H58V90Z" fill="#2b2a45" />
            <path
              d="M34 20H66L59 50H41Z"
              fill={conflicting ? "#e5383b" : "#ffb62b"}
            />
            <path
              d="M30 21 50 7 70 21ZM39 49H61V54H39Z"
              fill={conflicting ? "#8f1518" : "#2b2a45"}
            />
          </>
        )}
      />
    </>
  );
}
