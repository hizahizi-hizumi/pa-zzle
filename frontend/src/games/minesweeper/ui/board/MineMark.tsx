export function MineMark() {
  return (
    <svg
      viewBox="-16 -16 32 32"
      aria-hidden="true"
      className="size-full text-play-touch"
    >
      <circle cx={-0.9} cy={1.6} r={9.4} className="fill-current" />
      <rect
        x={-3.6}
        y={-10.1}
        width={5.4}
        height={5}
        transform="rotate(40 -0.9 1.6)"
        className="fill-current"
      />
      <path
        d="M6.1 -7.1C7.3 -9.5 8.8 -10.6 10.8 -10.6"
        strokeWidth={1.7}
        strokeLinecap="round"
        className="fill-none stroke-current"
      />
    </svg>
  );
}
