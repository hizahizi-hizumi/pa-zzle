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
      <path
        d="M50 8 60 24H40ZM50 92 60 76H40ZM8 50 24 40V60ZM92 50 76 40V60Z"
        className={bodyClassNameByTone[tone]}
      />
      <circle cx={50} cy={50} r={29} className="fill-(--blueprint-line)" />
      <circle cx={50} cy={50} r={23} className={bodyClassNameByTone[tone]} />
      <circle cx={50} cy={50} r={11} className="fill-(--blueprint-lens)" />
      {tone === "normal" && (
        <circle
          cx={50}
          cy={50}
          r={12}
          data-clear-part="lamp"
          data-clear-step={lampStep ?? undefined}
          className="fill-(--blueprint-online-lamp) opacity-0 in-data-completed:opacity-100"
        />
      )}
      <circle cx={45} cy={45} r={4} fill="white" />
    </svg>
  );
}
