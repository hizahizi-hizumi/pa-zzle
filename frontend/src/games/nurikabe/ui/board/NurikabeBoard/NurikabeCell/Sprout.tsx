type SproutProps = {
  violating: boolean;
  onMoss: boolean;
};

function getFillClassName(violating: boolean, onMoss: boolean): string {
  if (violating) return "fill-play-touch";
  return onMoss
    ? "fill-(--nurikabe-sprout-on-moss)"
    : "fill-(--nurikabe-sprout)";
}

export function Sprout({ violating, onMoss }: SproutProps) {
  return (
    <svg viewBox="0 0 100 100" className="size-full">
      <path
        d="M50 65C47 48.5 35 42.5 27.5 42.5C29 57.5 39.5 65 50 65C60.5 65 71 53 72.5 35C60.5 35 50 45.5 50 65Z"
        className={getFillClassName(violating, onMoss)}
      />
    </svg>
  );
}
