import type { WorldId } from "@/games/kotoba-ate/ui/prototype/world";

const lights = [
  [8, 16, 5],
  [20, 11, 3],
  [33, 18, 4],
  [51, 10, 3],
  [66, 17, 5],
  [80, 12, 3],
  [93, 19, 4],
] as const;

export function WorldGround({ world }: { world: WorldId }) {
  return (
    <div className="ka-ground" data-world={world}>
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <filter id="ka-chalk" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.85"
            numOctaves="2"
            seed="4"
            result="n"
          />
          <feColorMatrix
            in="n"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -4.2 3.5"
            result="m"
          />
          <feComposite in="SourceGraphic" in2="m" operator="in" />
        </filter>
      </svg>
      {world === "lantern" ? (
        <>
          <i
            className="ka-firework"
            style={{
              left: "calc(24% - 95px)",
              top: "1%",
              background:
                "repeating-conic-gradient(#ff9db3 0 3deg, #0000 3deg 15deg)",
            }}
          />
          <i
            className="ka-firework"
            style={{
              left: "calc(78% - 95px)",
              top: "-3%",
              background:
                "repeating-conic-gradient(#a5dcff 0 3deg, #0000 3deg 15deg)",
            }}
          />
        </>
      ) : null}
      {world === "lantern"
        ? lights.map(([x, y, size]) => (
            <i
              key={x}
              className="ka-light"
              style={{
                left: `${x}%`,
                top: `${y}%`,
                width: `${size}vmin`,
                height: `${size}vmin`,
              }}
            />
          ))
        : null}
    </div>
  );
}
