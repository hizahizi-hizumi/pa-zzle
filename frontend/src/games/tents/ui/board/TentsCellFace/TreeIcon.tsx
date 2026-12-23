type TreeIconProps = {
  tone: "normal" | "violated";
};

const toneClassNames = {
  normal: {
    canopy: "fill-(--camp-canopy)",
    light: "fill-(--camp-canopy-light)",
    trunk: "fill-(--camp-trunk)",
  },
  violated: {
    canopy: "fill-(--camp-violated)",
    light: "fill-(--camp-violated)",
    trunk: "fill-(--camp-violated-shade)",
  },
} as const satisfies Record<
  TreeIconProps["tone"],
  { canopy: string; light: string; trunk: string }
>;

export function TreeIcon({ tone }: TreeIconProps) {
  const { canopy, light, trunk } = toneClassNames[tone];
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className="size-full">
      <rect x="44" y="66" width="12" height="24" rx="2" className={trunk} />
      <circle cx="50" cy="32" r="22" className={canopy} />
      <circle cx="32" cy="52" r="20" className={canopy} />
      <circle cx="68" cy="52" r="20" className={canopy} />
      <circle cx="42" cy="30" r="9" className={light} />
      <circle cx="29" cy="48" r="6" className={light} />
    </svg>
  );
}
