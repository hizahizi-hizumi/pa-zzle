export const seamStrokeClassNames = {
  back: "stroke-[#b4bdc3]",
  // 白地では `back` と同じ色に見せ、字面の上では淡く切れ目を見せるため、半透明で重ねる。
  front: "stroke-[#e4e8ea]/45",
} as const;
