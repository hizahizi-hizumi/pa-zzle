type LeafProps = { x: number; y: number; angle: number; size: number };

function Leaf({ x, y, angle, size }: LeafProps) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`}>
      <path d="M0 0C3-5 11-6 17 0C11 5 4 5 0 0Z" fill="#4f8a4b" />
      <path d="M0 0C3-5 11-6 17 0Z" fill="#6fa661" />
      <path d="M1 0H15" stroke="#326a3a" strokeWidth=".6" fill="none" />
    </g>
  );
}

function Lemon({ x, y, angle, size }: LeafProps) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`}>
      <path
        d="M-12 0C-10-2-9-8 0-8C8-8 9-3 12-1C13 0 13 1 12 1C9 3 8 8 0 8C-9 8-10 2-12 0Z"
        fill="#f0b92c"
      />
      <path d="M-10-1C-8-3-8-7 0-7C6-7 8-3 9-1C5 2-5 3-10-1Z" fill="#fad65a" />
      <path
        d="M-5-4C-3-6 0-6 2-5"
        stroke="#fff3bd"
        strokeWidth="1.1"
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}

const leaves: LeafProps[] = [
  { x: 14, y: 20, angle: -38, size: 1.05 },
  { x: 24, y: 27, angle: -70, size: 1 },
  { x: 38, y: 31, angle: -40, size: 1.1 },
  { x: 55, y: 33, angle: -62, size: 1 },
  { x: 67, y: 37, angle: -20, size: 1.15 },
  { x: 80, y: 47, angle: -55, size: 0.9 },
  { x: 86, y: 60, angle: 40, size: 0.6 },
  { x: 20, y: 25, angle: 95, size: 1.05 },
  { x: 31, y: 31, angle: 130, size: 1.1 },
  { x: 50, y: 33, angle: 60, size: 1 },
  { x: 40, y: 58, angle: 150, size: 1.1 },
  { x: 38, y: 68, angle: 60, size: 1.1 },
  { x: 47, y: 47, angle: 175, size: 0.8 },
  { x: 72, y: 41, angle: 105, size: 1 },
  { x: 33, y: 80, angle: 165, size: 0.95 },
];

const lemons: LeafProps[] = [
  { x: 24, y: 52, angle: 80, size: 1.05 },
  { x: 60, y: 57, angle: 75, size: 1.15 },
  { x: 80, y: 70, angle: 100, size: 0.95 },
  { x: 50, y: 79, angle: 20, size: 1 },
  { x: 72, y: 20, angle: -15, size: 0.85 },
  { x: 40, y: 15, angle: 10, size: 0.75 },
];

export function LemonPicture() {
  return (
    <>
      <rect width="100" height="100" fill="#fdfbf3" />
      <g stroke="#7c5a35" strokeWidth="1.8" strokeLinecap="round" fill="none">
        <path d="M9 12C20 32 52 28 70 38C84 46 88 58 86 66" />
        <path d="M46 32C50 48 34 62 38 76M38 74C42 80 44 80 48 79" />
        <path d="M22 28C28 36 25 40 24 44M62 35C60 42 60 44 60 48M68 36C72 30 72 28 72 24M38 29C36 24 38 22 40 20" />
      </g>
      {leaves.map((leaf) => (
        <Leaf key={`${leaf.x}-${leaf.y}`} {...leaf} />
      ))}
      {lemons.map((lemon) => (
        <Lemon key={`${lemon.x}-${lemon.y}`} {...lemon} />
      ))}
      <rect
        x="2.6"
        y="2.6"
        width="94.8"
        height="94.8"
        fill="none"
        stroke="#4f86c6"
        strokeWidth="1.5"
      />
      <rect
        x="4.9"
        y="4.9"
        width="90.2"
        height="90.2"
        fill="none"
        stroke="#e2a93a"
        strokeWidth=".7"
      />
    </>
  );
}

const rings = [
  { inner: 0, outer: 13, count: 8, colors: ["#ffd45c", "#ffbf3d"] },
  { inner: 13, outer: 29, count: 16, colors: ["#f58a4b", "#ffb35a"] },
  { inner: 29, outer: 46, count: 16, colors: ["#e2607a", "#c85a9a"] },
  { inner: 46, outer: 80, count: 32, colors: ["#5aa6d8", "#7cc6c9"] },
];

function polar(radius: number, turn: number): string {
  const angle = turn * 2 * Math.PI - Math.PI / 2;
  return `${(50 + radius * Math.cos(angle)).toFixed(2)} ${(50 + radius * Math.sin(angle)).toFixed(2)}`;
}

export function RoseWindowPicture() {
  return (
    <g stroke="#3b3942" strokeWidth=".85" strokeLinejoin="round">
      {rings.flatMap(({ inner, outer, count, colors }) =>
        Array.from({ length: count }, (_, index) => (
          <path
            // biome-ignore lint/suspicious/noArrayIndexKey: 並びの変わらない扇形
            key={`${inner}-${index}`}
            fill={colors[index % 2]}
            d={`M${polar(inner, index / count)}L${polar(outer, index / count)}A${outer} ${outer} 0 0 1 ${polar(outer, (index + 1) / count)}L${polar(inner, (index + 1) / count)}A${inner} ${inner} 0 0 0 ${polar(inner, index / count)}Z`}
          />
        )),
      )}
    </g>
  );
}
