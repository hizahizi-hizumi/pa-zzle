type TentIconProps = {
  tone: "normal" | "violated";
  /** 渡すと、クリアでともる灯りを重ねる。 */
  lanternClearStep?: number | null;
};

const toneClassNames = {
  normal: { cloth: "fill-(--camp-tent)", shade: "fill-(--camp-tent-shade)" },
  violated: {
    cloth: "fill-(--camp-violated)",
    shade: "fill-(--camp-violated-shade)",
  },
} as const satisfies Record<
  TentIconProps["tone"],
  { cloth: string; shade: string }
>;

const doorPath = "M50 36 66 82H34Z";

export function TentIcon({ tone, lanternClearStep = null }: TentIconProps) {
  const { cloth, shade } = toneClassNames[tone];
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className="size-full">
      <path
        d="M44 12 50 20 56 12M10 82 4 88M90 82 96 88"
        className="fill-none stroke-(--camp-trunk)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path d="M50 18 92 82H8Z" className={cloth} />
      <path d="M50 18 92 82H66L50 36Z" className={shade} />
      <path d={doorPath} className="fill-(--camp-tent-door)" />
      {lanternClearStep !== null && (
        <path
          d={doorPath}
          data-clear-part="lantern"
          data-clear-step={lanternClearStep}
          className="fill-(--camp-lantern) opacity-0 in-data-completed:opacity-100"
        />
      )}
    </svg>
  );
}
