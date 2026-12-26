export const make24ToneClassNames = {
  ground: "bg-[#cbd5ee]",
  ink: "text-[#12235a]",
  /** 打ちかけの数字と、補って見せる閉じかっこ。 */
  pendingInk: "text-[#12235a]/30",
  unreachedTarget: "text-[#8296ce]",
  numberKey: "bg-[#a9c1fb] text-[#12235a]",
  usedNumberKey: "bg-[#a9c1fb]/40 text-transparent",
  operatorKey: "text-[#12235a]/85",
  deleteKey: "text-[#12235a]/70",
} as const;
