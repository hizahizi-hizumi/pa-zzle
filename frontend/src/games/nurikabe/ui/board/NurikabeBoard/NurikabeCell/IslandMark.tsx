type IslandMarkProps = {
  violating: boolean;
};

export function IslandMark({ violating }: IslandMarkProps) {
  return (
    <svg viewBox="0 0 100 100" className="size-full">
      <circle
        cx={50}
        cy={50}
        r={9}
        className={violating ? "fill-play-touch" : "fill-play-mark"}
      />
    </svg>
  );
}
