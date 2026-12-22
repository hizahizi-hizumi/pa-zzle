type LightUpCameraProps = {
  tone: "normal" | "violated";
  /** 完成で点く動作ランプ。段の番号を渡すと、その段で点く。 */
  lampStep?: number | null;
};

const bodyClassNameByTone = {
  normal: "fill-(--blueprint-camera)",
  violated: "fill-(--blueprint-violated-camera)",
} as const satisfies Record<LightUpCameraProps["tone"], string>;

export function LightUpCamera({ tone, lampStep }: LightUpCameraProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full"
    >
      <circle cx={50} cy={50} r={44} className="fill-(--blueprint-line)" />
      <g className={bodyClassNameByTone[tone]}>
        <rect x={17} y={23} width={66} height={19} rx={4} />
        <path d="M21 47H79A29 29 0 0 1 21 47Z" />
      </g>
      <circle cx={50} cy={59} r={10} className="fill-(--blueprint-lens)" />
      {tone === "normal" && (
        <circle
          cx={50}
          cy={59}
          r={11}
          data-clear-part="lamp"
          data-clear-step={lampStep ?? undefined}
          className="fill-(--blueprint-online-lamp) opacity-0 in-data-completed:opacity-100"
        />
      )}
    </svg>
  );
}
