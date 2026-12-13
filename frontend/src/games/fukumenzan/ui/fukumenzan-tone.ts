export const fukumenzanToneClassNames = {
  paper: "bg-[#f3efe4] dark:bg-[#202328]",
  paperRule: "stroke-[#ddd5c1] dark:stroke-[#2e3238]",
  ink: "text-[#3b3933] dark:text-[#d9d4c7]",
  inkLine: "bg-[#3b3933] dark:bg-[#d9d4c7]",
  cardFace:
    "bg-[#fffdf7] border-[#b4aa8f] text-[#24221d] dark:bg-[#3a3e46] dark:border-[#646a75] dark:text-[#f3efe5]",
  cardSlot: "border-[#c9c0a8] dark:border-[#3f444c]",
  selection: "outline-[#2f6fb3] dark:outline-[#86b8ee]",
  selectionFrame: "border-[#2f6fb3] dark:border-[#86b8ee]",
  selectionFill: "bg-[#2f6fb3] dark:bg-[#86b8ee]",
  notice: "text-[#c22f3a] dark:text-[#ff8080]",
  noticeFill: "bg-[#c22f3a]/15 dark:bg-[#ff8080]/20",
  noticeLine: "bg-[#c22f3a] dark:bg-[#ff8080]",
  candidate: "text-[#3b3933] dark:text-[#d9d4c7]",
  candidateFill: "bg-[#ddd5c1]/85 dark:bg-[#2e3238]/90",
  pencilCard:
    "border-[#8c8677] text-[#3b3933] dark:border-[#8f8b80] dark:text-[#d9d4c7]",
  notesToggle: {
    active:
      "transition-none border border-dashed border-[#5d5a51] bg-[#ddd5c1]/70 text-[#3b3933] focus-visible:bg-[#ddd5c1] dark:border-[#bdb8ab] dark:bg-[#2e3238] dark:text-[#d9d4c7]",
    inactive:
      "transition-none border border-transparent text-[#5d5a51] hover:bg-[#ddd5c1]/40 hover:text-[#3b3933] focus-visible:bg-[#ddd5c1]/60 focus-visible:text-[#3b3933] dark:text-[#bdb8ab] dark:hover:bg-[#2e3238]/60 dark:hover:text-[#d9d4c7] dark:focus-visible:bg-[#2e3238] dark:focus-visible:text-[#d9d4c7]",
  },
} as const;
