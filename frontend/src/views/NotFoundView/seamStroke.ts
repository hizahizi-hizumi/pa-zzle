export const seamStrokeClassNames = {
  back: "stroke-[color-mix(in_oklab,var(--color-muted-foreground)_20%,var(--color-background))]",
  // 白地では `back` と同じ色に見せ、字面の上では淡く切れ目を見せるため、半透明で重ねる。
  front:
    "stroke-[color-mix(in_oklab,var(--color-muted-foreground)_20%,var(--color-background))]/40",
} as const;
