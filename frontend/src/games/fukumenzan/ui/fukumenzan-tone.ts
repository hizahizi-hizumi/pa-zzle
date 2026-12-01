/**
 * 紙に鉛筆で書く筆算を題材にした色。色は役割ごとに1つにし、同じ意味の所で使い回す。
 * - 地は方眼のある紙。式の文字と罫線は鉛筆の黒鉛の色で書く。
 * - 札は紙より明るい厚紙の面に濃い数字を刷る。式の文字に入れた札も、列にある札と同じ面と数字にする。
 * - 選んでいる文字と札は、青鉛筆の色の輪郭で示す。
 * - 知らせ（先頭の0・計算違い）は赤鉛筆の色にする。メモ（文字の候補）は、知らせと紛れない黒鉛の色で、刷った札の数字より
 *   細く小さく、文字の下に書く。候補のある文字のマスにだけ罫線の色の淡い地を敷き、どの文字の候補かを地のまとまりで示す。
 *   メモの間の札も、同じ細い字と点線の縁で、鉛筆で書く数字として描く。
 * - メモの切り替えは黒鉛の色で書く。オンは、メモの間の札と同じ黒鉛の点線の縁で囲み、罫線の色の地を敷く。色でなく縁と地の
 *   有無でオフと見分け、盤面より目立たせない。青鉛筆は選び、赤鉛筆は知らせに使うので、オンの姿には使わない。押したその時に
 *   オンとオフが入れ替わって見えるよう、色を移り変わらせない。待ったは全ゲームで同じアプリの物なので、既定の色のままにする。
 */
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
