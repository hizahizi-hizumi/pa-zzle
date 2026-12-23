const blossoms = [
  { x: 20, y: 22, radius: 11 },
  { x: 80, y: 24, radius: 7 },
  { x: 79, y: 79, radius: 10 },
] as const;

type MossBloomsProps = {
  step: number;
};

export function MossBlooms({ step }: MossBloomsProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      className="absolute inset-0 size-full"
    >
      {blossoms.map(({ x, y, radius }) => (
        <g
          key={x}
          data-bloom-step={step}
          className="origin-center [transform-box:fill-box]"
        >
          <circle
            cx={x}
            cy={y}
            r={radius}
            className="fill-(--nurikabe-petal)"
          />
          <circle
            cx={x}
            cy={y}
            r={radius * 0.35}
            className="fill-(--nurikabe-stamen)"
          />
        </g>
      ))}
    </svg>
  );
}
