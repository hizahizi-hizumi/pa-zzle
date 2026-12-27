export function NoCameraMark() {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full stroke-play-mark"
    >
      <path
        d="M38 38 62 62M62 38 38 62"
        strokeLinecap="round"
        className="stroke-(length:--light-up-mark-line-width)"
      />
    </svg>
  );
}
