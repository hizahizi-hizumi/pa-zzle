import {
  CLEAR_LEAD_MS,
  CLEAR_PART_MS,
  CLEAR_SPREAD_MS,
  getClearSpreadDelayMs,
} from "@/games/play-motion";

/** 完成の見せ方を比べるための、試作だけの切り替え。 */
export const motionOptions = [
  { id: 1, label: "1 広がる" },
  { id: 2, label: "2 斜め" },
  { id: 3, label: "3 囲む" },
  { id: 4, label: "4 ピース" },
  { id: 5, label: "5 別々" },
] as const;
export type MotionOption = (typeof motionOptions)[number]["id"];

const KEY = "motion-option";

export function getMotionOption(): MotionOption {
  return (Number(sessionStorage.getItem(KEY)) || 1) as MotionOption;
}

export function setMotionOption(option: MotionOption) {
  sessionStorage.setItem(KEY, String(option));
}

/** 盤の中身が、完成で答えだけの姿へ変わる案か。 */
export function changesBoard(): boolean {
  return getMotionOption() <= 2;
}

/** 背景の斜めの境目と同じ傾きの線が、盤を左から右へ1回横切って、それぞれの物に届く時刻。 */
export function getSlantDelayMs(element: Element, board: Element): number {
  const box = board.getBoundingClientRect();
  const rect = element.getBoundingClientRect();
  const x = (rect.left + rect.width / 2 - box.left) / box.width;
  const y = (rect.top + rect.height / 2 - box.top) / box.height;
  return getClearSpreadDelayMs(3 * x - y + 1, 4);
}

/** 盤の縁を、最後に触れた所のいちばん近くから両回りに1本の線で囲み、反対側で閉じる。 */
export function drawClosingLine(
  board: HTMLElement,
  origin: { x: number; y: number },
): Animation[] {
  const { width, height } = board.getBoundingClientRect();
  const px = origin.x * width;
  const py = origin.y * height;
  const length = 2 * (width + height);
  const sides = [
    { gap: py, at: px },
    { gap: width - px, at: width + py },
    { gap: height - py, at: width + height + (width - px) },
    { gap: px, at: 2 * width + height + (height - py) },
  ];
  const start = sides.reduce((a, b) => (b.gap < a.gap ? b : a)).at;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute(
    "style",
    "position:absolute;inset:0;width:100%;height:100%;overflow:visible;z-index:5;pointer-events:none",
  );
  svg.dataset["closingLine"] = "";
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  board.append(svg);
  const timing = {
    delay: CLEAR_LEAD_MS,
    duration: CLEAR_SPREAD_MS + CLEAR_PART_MS,
    easing: "cubic-bezier(0.45, 0, 0.2, 1)",
    fill: "both",
  } as const;
  // 両回りに同じ速さで伸ばすため、始まりの点から前と後ろへ半周ずつ描く。
  const points = (from: number, to: number) => {
    const at = (distance: number) => {
      const d = ((distance % length) + length) % length;
      if (d <= width) return `${d} 0`;
      if (d <= width + height) return `${width} ${d - width}`;
      if (d <= 2 * width + height) return `${2 * width + height - d} ${height}`;
      return `0 ${length - d}`;
    };
    const step = to > from ? 1 : -1;
    const corners = [-1, 0, 1, 2]
      .flatMap((turn) =>
        [0, width, width + height, 2 * width + height].map(
          (corner) => corner + turn * length,
        ),
      )
      .filter(
        (corner) => (corner - from) * step > 0 && (to - corner) * step > 0,
      )
      .sort((a, b) => (a - b) * step);
    return `M${[from, ...corners, to].map(at).join("L")}`;
  };
  return [start + length / 2, start - length / 2].map((end) => {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", points(start, end));
    path.setAttribute("pathLength", "1");
    path.setAttribute(
      "style",
      "fill:none;stroke:color-mix(in oklab, var(--play-own-color) 50%, black);stroke-width:5;stroke-linecap:square;stroke-dasharray:1.01",
    );
    svg.append(path);
    return path.animate(
      [{ strokeDashoffset: 1.01 }, { strokeDashoffset: 0 }],
      timing,
    );
  });
}

/** 何も動かさない案でも、最後の1手を見せてから結果へ進むまでの間。 */
export const STILL_HOLD_MS = 700;
