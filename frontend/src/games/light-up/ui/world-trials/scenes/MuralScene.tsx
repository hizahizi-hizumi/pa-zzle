import type { SceneModel } from "@/games/light-up/ui/world-trials/scene-model";
import {
  SceneClues,
  SceneCovers,
  SceneGrid,
  SceneMarks,
  ScenePieces,
} from "@/games/light-up/ui/world-trials/scene-parts";

/** 床一面の絵。切り紙のような大きな色面だけで描く。 */
export function FloorPainting() {
  return (
    <>
      <rect width="1000" height="1000" fill="#fbeecb" />
      <path
        d="M480 0H1000V470C850 520 610 430 520 280 470 200 450 90 480 0Z"
        fill="#b5dbea"
      />
      <circle cx="260" cy="270" r="215" fill="#ffd98a" />
      <path
        d="M0 610C190 470 390 520 560 640 710 745 860 690 1000 560V1000H0Z"
        fill="#a9d8b2"
      />
      <path
        d="M0 830C170 740 330 880 520 820 690 768 840 790 1000 870V1000H0Z"
        fill="#8fc6e2"
      />
      <path
        transform="translate(790 230) scale(1.35) translate(-790 -210)"
        d="M640 210C690 130 760 130 790 190 830 130 910 140 940 220 880 190 830 210 795 265 760 210 700 190 640 210Z"
        fill="#fffaf0"
      />
      <g fill="#f5a98c">
        <path d="M770 960C745 800 750 620 800 440L822 446C782 620 780 800 800 960Z" />
        <ellipse
          cx="722"
          cy="560"
          rx="78"
          ry="30"
          transform="rotate(28 722 560)"
        />
        <ellipse
          cx="880"
          cy="520"
          rx="78"
          ry="30"
          transform="rotate(-38 880 520)"
        />
        <ellipse
          cx="690"
          cy="690"
          rx="84"
          ry="32"
          transform="rotate(22 690 690)"
        />
        <ellipse
          cx="862"
          cy="660"
          rx="84"
          ry="32"
          transform="rotate(-30 862 660)"
        />
        <ellipse cx="808" cy="420" rx="28" ry="72" />
      </g>
    </>
  );
}

const violation = "#e5383b";

export function MuralScene({ model }: { model: SceneModel }) {
  return (
    <>
      <g transform={`scale(${model.extent / 1000})`}>
        <FloorPainting />
      </g>
      {!model.complete && (
        <SceneGrid model={model} stroke="rgb(60 45 30 / 0.16)" />
      )}
      <SceneCovers model={model} fill="#37446f" opacity={0.94} />
      {!model.complete && (
        <SceneGrid model={model} stroke="rgb(255 255 255 / 0.1)" />
      )}
      {model.bulbs.map(({ index, x, y }) => (
        <circle
          key={index}
          cx={x + 50}
          cy={y + 50}
          r={62}
          fill="#fff6d2"
          opacity={0.55}
        />
      ))}
      {model.black.map(({ index, x, y }) => (
        <g key={index}>
          <rect x={x} y={y} width={100} height={100} fill="#090b17" />
          <rect
            x={x + 7}
            y={y + 7}
            width={86}
            height={80}
            rx={4}
            fill="#161a2e"
          />
        </g>
      ))}
      <SceneClues model={model} fill="#f4ecd8" over="#ff6b62" dy={-3} />
      <SceneMarks
        model={model}
        render={({ view }) => (
          <circle
            cx={50}
            cy={50}
            r={10}
            fill={view.lit ? "#7a6038" : "#ccd6f2"}
          />
        )}
      />
      <g
        opacity={model.complete ? 0.55 : 1}
        className="transition-opacity duration-500 motion-reduce:transition-none"
      >
        <ScenePieces
          model={model}
          render={(conflicting) => (
            <>
              <circle
                cx={50}
                cy={50}
                r={36}
                fill={conflicting ? "#ffd3cd" : "#fffdf2"}
              />
              <circle
                cx={50}
                cy={50}
                r={27}
                fill={conflicting ? violation : "#ffb81f"}
              />
              <path
                d="M38 44A14 14 0 0 1 50 35"
                stroke="#fff"
                strokeWidth={6}
                strokeLinecap="round"
                fill="none"
              />
              <circle cx={50} cy={50} r={5} fill="#3a2a10" />
            </>
          )}
        />
      </g>
    </>
  );
}
