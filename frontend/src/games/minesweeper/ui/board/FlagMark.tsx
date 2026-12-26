const placeClassNames = {
  cell: "size-[92%]",
  modeToggle: "mr-[1.5px] -ml-[2.5px] size-6.75",
} as const;

type FlagMarkProps = {
  place: keyof typeof placeClassNames;
  /** `inherit` は、押されている切り替えの中などで、まわりの字と同じ1色にする。 */
  tone?: "own" | "inherit";
};

export function FlagMark({ place, tone = "own" }: FlagMarkProps) {
  const own = tone === "own";
  return (
    <svg
      viewBox="-16 -16 32 32"
      aria-hidden="true"
      className={placeClassNames[place]}
    >
      <path
        d="M-8 -11.5h2.6v24h-2.6zM-13 11h12.6v2.6h-12.6z"
        className={own ? "fill-play-given" : "fill-current"}
      />
      <path
        d="M-6 -11.5L12.5 -4L-6 3.5z"
        strokeWidth={1.6}
        strokeLinejoin="round"
        // 布と伏せたマスは明るさが近く、色を見分けにくい人にも形が分かるよう、濃い縁を付ける。
        className={own ? "fill-play-own stroke-play-given" : "fill-current"}
      />
    </svg>
  );
}
