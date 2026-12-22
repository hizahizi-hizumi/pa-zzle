import type { CSSProperties, ReactNode } from "react";
import type { LightUpWorldId } from "@/games/light-up/ui/world-trials/world-selection";

type WorldId = Exclude<LightUpWorldId, "now">;

const groundColors = {
  mural: "#e9e3d7",
  lighthouse: "#efe6cf",
  "snow-town": "#dfe7f6",
  blueprint: "#e8d9bd",
  field: "#d7ebb9",
} as const satisfies Record<WorldId, string>;

const bottomPaints = {
  mural: "#b98f63",
  lighthouse: "#cdbd90",
  "snow-town": "#b9c9ea",
  blueprint: "#d6c19b",
  field: "#8cc463",
} as const satisfies Record<WorldId, string>;

/** 画面の下端に沿わせて描く風景。幅 400・高さ 150 の座標で、広い画面では横に続きの地だけを伸ばす。 */
const bottomScenes = {
  mural: (
    <>
      <rect x="-1000" y="96" width="2400" height="60" fill="#b98f63" />
      <rect x="-1000" y="90" width="2400" height="8" fill="#cfc6b5" />
      <g className="md:-translate-x-[300px]">
        <path
          d="M34 108H134V116H34ZM44 116H52V136H44ZM116 116H124V136H116Z"
          fill="#5b4632"
        />
      </g>
      <g className="md:translate-x-[300px]">
        <g fill="#7f766a">
          <rect x="282" y="70" width="5" height="62" />
          <rect x="362" y="70" width="5" height="62" />
          <circle cx="284.500" cy="68" r="5" />
          <circle cx="364.500" cy="68" r="5" />
          <rect x="274" y="130" width="21" height="6" rx="3" />
          <rect x="354" y="130" width="21" height="6" rx="3" />
        </g>
        <path
          d="M285 78Q324.500 116 364 78"
          fill="none"
          stroke="#9b2f3f"
          strokeWidth="6"
        />
      </g>
    </>
  ),
  lighthouse: (
    <>
      <path
        d="M-1000 118C-300 108-60 126 40 106S190 126 260 112 420 104 1400 120V160H-1000Z"
        fill="#dccfa8"
      />
      <path
        d="M-1000 134C-300 124-60 142 60 124S230 142 300 128 440 122 1400 136V160H-1000Z"
        fill="#cdbd90"
      />
      <g className="md:-translate-x-[300px]">
        <g
          transform="translate(62 62)"
          fill="none"
          stroke="#8b7649"
          strokeWidth="2"
        >
          <circle r="34" />
          <circle r="27" />
          <path d="M0-42 7-7 42 0 7 7 0 42-7 7-42 0-7-7Z" fill="#8b7649" />
          <path d="M0-42V42M-42 0H42" stroke="#efe6cf" strokeWidth="1.500" />
        </g>
      </g>
      <g className="md:translate-x-[300px]">
        <path
          d="M288 92 330 26 338 30 304 98ZM330 26 372 92 364 98 330 40Z"
          fill="#a8894a"
        />
        <circle cx="331" cy="28" r="8" fill="#7d6430" />
      </g>
    </>
  ),
  "snow-town": (
    <>
      <path
        d="M-1000 96C-300 70 0 104 110 84S300 66 420 92 900 80 1400 96V160H-1000Z"
        fill="#cbd8f1"
      />
      <g>
        <g className="md:-translate-x-[300px]">
          <path d="M30 92 52 40 74 92ZM36 72 52 26 68 72Z" fill="#5f7a94" />
          <path d="M44 48 52 26 60 48 52 44Z" fill="#fff" />
          <rect x="49" y="92" width="6" height="12" fill="#6b5a55" />
          <path d="M84 100 98 64 112 100ZM88 86 98 54 108 86Z" fill="#7d97ae" />
          <path d="M93 68 98 54 103 68 98 66Z" fill="#fff" />
        </g>
        <g className="md:translate-x-[300px]">
          <path
            d="M318 88 340 34 362 88ZM324 68 340 20 356 68Z"
            fill="#5f7a94"
          />
          <path d="M332 44 340 20 348 44 340 40Z" fill="#fff" />
          <rect x="337" y="88" width="6" height="12" fill="#6b5a55" />
        </g>
      </g>
      <path
        d="M-1000 124C-300 112 40 132 160 116S360 118 1400 124V160H-1000Z"
        fill="#b9c9ea"
      />
    </>
  ),
  blueprint: (
    <>
      <rect x="-1000" y="140" width="2400" height="20" fill="#d6c19b" />
      <g className="md:-translate-x-[300px]">
        <g transform="translate(22 60) rotate(-9)">
          <rect width="128" height="24" rx="2" fill="#f3b63f" />
          <path
            d="M12 0V9M24 0V13M36 0V9M48 0V13M60 0V9M72 0V13M84 0V9M96 0V13M108 0V9"
            stroke="#6e4a10"
            strokeWidth="2"
          />
        </g>
      </g>
      <g className="md:translate-x-[300px]">
        <g transform="translate(272 88) rotate(-24)">
          <rect width="86" height="13" fill="#c8413c" />
          <path d="M86 0 108 6.500 86 13Z" fill="#f2dcb8" />
          <path d="M100 4 108 6.500 100 9Z" fill="#2d2a28" />
          <rect x="-12" width="12" height="13" rx="3" fill="#ec9e9a" />
        </g>
      </g>
    </>
  ),
  field: (
    <>
      <path
        d="M-1000 92C-300 74 20 100 130 84S320 78 1400 92V160H-1000Z"
        fill="#a9d67e"
      />
      <g fill="#f7f1e1">
        <path d="M-1000 78H1400V86H-1000ZM-1000 98H1400V106H-1000Z" />
        {Array.from({ length: 41 }, (_, i) => i * 60 - 1002).map((x) => (
          <path key={x} d={`M${x - 7} 116V66L${x} 57 ${x + 7} 66V116Z`} />
        ))}
      </g>
      <path
        d="M-1000 118C-300 110 20 126 130 116S320 112 1400 120V160H-1000Z"
        fill="#8cc463"
      />
    </>
  ),
} as const satisfies Record<WorldId, ReactNode>;

export function WorldGround({ world }: { world: WorldId }) {
  return (
    <div
      className="relative size-full overflow-hidden"
      style={
        {
          backgroundColor: groundColors[world],
          "--browser-bottom-paint": bottomPaints[world],
        } as CSSProperties
      }
    >
      <svg
        viewBox="0 0 400 150"
        aria-hidden="true"
        className="absolute bottom-0 left-1/2 h-[9.5rem] w-[25.333rem] -translate-x-1/2 overflow-visible"
      >
        {bottomScenes[world]}
      </svg>
    </div>
  );
}

const frameShadows = {
  mural: "0 0 0 4px #cfa25a, 0 0 0 9px #7a5526",
  lighthouse: "0 0 0 2px #efe6cf, 0 0 0 4px #8b7649",
  "snow-town": "0 0 0 6px #f8faff",
  blueprint: "0 0 0 8px #123f7c",
  field: "0 0 0 6px #8a5c30",
} as const satisfies Record<WorldId, string>;

export function getWorldFrameShadow(world: WorldId): string {
  return frameShadows[world];
}
