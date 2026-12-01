/**
 * 紙に鉛筆で書く筆算を題材にした色。色は役割ごとに1つにし、同じ意味の所で使い回す。
 * - 地は方眼のある紙。式の文字と罫線は鉛筆の黒鉛の色で書く。
 * - 札は紙より明るい厚紙の面に濃い数字を刷る。式の文字に入れた札も、列にある札と同じ面と数字にする。
 * - 選んでいる文字と札は、青鉛筆の色の輪郭で示す。
 * - 知らせ（先頭の0・計算違い）は赤鉛筆の色にする。メモ（文字の候補）は、知らせと紛れない黒鉛の色で、刷った札の数字より
 *   細く書く。候補は紙に薄く敷いた地の上に書き、どの文字のマスの候補かを地のまとまりで示す。メモの間の札も、同じ細い字と
 *   点線の縁で、鉛筆で書く数字として描く。
 * - 入力の段のボタン（待った・メモの切り替え）は黒鉛の色で書く。メモの切り替えのオンは、黒鉛で塗りつぶして紙の色で
 *   抜き、色でなく明暗の反転でオフと見分ける。青鉛筆は選び、赤鉛筆は知らせに使うので、オンの姿には使わない。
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
  playAction: {
    active:
      "bg-[#3b3933] text-[#f3efe4] focus-visible:bg-[#24221d] dark:bg-[#d9d4c7] dark:text-[#202328] dark:focus-visible:bg-[#f3efe5]",
    inactive:
      "text-[#5d5a51] hover:bg-[#ddd5c1]/60 hover:text-[#3b3933] focus-visible:bg-[#ddd5c1] focus-visible:text-[#3b3933] dark:text-[#bdb8ab] dark:hover:bg-[#2e3238] dark:hover:text-[#d9d4c7] dark:focus-visible:bg-[#2e3238] dark:focus-visible:text-[#d9d4c7]",
  },
} as const;
