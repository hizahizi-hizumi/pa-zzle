/** 式・目標・ボタン・地を、1つの青の濃淡で塗る。 */
export const make24ToneClassNames = {
  ground: "bg-[#c9d9ff]",
  ink: "text-[#12235a]",
  /** 打つ前の目標の「= 24」。 */
  aimedTarget: "text-[#8296ce]",
  numberKey: "bg-[#a9c1fb] text-[#12235a]",
  usedNumberKey: "bg-[#a9c1fb]/40 text-transparent",
  operatorKey: "text-[#12235a]/85",
  deleteKey: "text-[#12235a]/70",
} as const;
