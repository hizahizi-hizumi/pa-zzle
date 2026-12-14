import {
  type CSSProperties,
  createContext,
  Fragment,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  type SyntheticEvent,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { HowToPlayExampleResetButton } from "@/components/HowToPlayExampleResetButton";
import { cn } from "@/lib/utils";

export type HowToPlayExampleArrangement = "side-by-side" | "stacked";

type HowToPlayExamplePanelProps = {
  children: ReactNode;
  arrangement?: HowToPlayExampleArrangement;
  resettable?: boolean;
  ground?: ReactNode;
};

type ResetButtonPlacement =
  | "beside-example"
  | "beside-caption"
  | "top-corner"
  | "below-examples";

type ResetButtonSpot = { side: "left" | "right"; top: number };

type ResetButtonPosition = {
  placement: ResetButtonPlacement;
  spaceBelowPx: number;
  belowBoard: boolean;
};

type ResetButtonLayout = ResetButtonPosition & {
  spots: readonly (ResetButtonSpot | null)[];
};

// 判定の下に重ねる理由行が次の盤面と接触しないよう間を取る。
const arrangementClassNames = {
  "side-by-side":
    "flex flex-wrap items-end justify-center gap-x-8 gap-y-10 lg:gap-x-10",
  stacked: "flex flex-col items-center gap-10",
} as const satisfies Record<HowToPlayExampleArrangement, string>;

// 例の始まる高さをそろえる。ボタンの真上が盤面のときだけ、触る前に例が上へ寄らないよう上下を同じ余白にする。
// 中の図が面内の動きに使える高さを求めるため、上の余白をCSS変数で渡す。
const placementClassNames = {
  "beside-example": {
    panel: "py-8 [--how-to-play-panel-padding-block:--spacing(8)]",
    button: "",
  },
  "beside-caption": {
    panel: "py-8 [--how-to-play-panel-padding-block:--spacing(8)]",
    button: "right-0 -bottom-2",
  },
  "top-corner": {
    panel: "py-8 [--how-to-play-panel-padding-block:--spacing(8)]",
    button: "right-0 -top-4",
  },
  "below-examples": {
    panel:
      "pt-(--how-to-play-panel-padding-block) pb-[calc(var(--how-to-play-reset-space-below)+--spacing(12))] [--how-to-play-panel-padding-block:--spacing(8)] data-[reset-button-below-board]:[--how-to-play-panel-padding-block:calc(var(--how-to-play-reset-space-below)+--spacing(12))]",
    button:
      "right-0 -bottom-[calc(var(--how-to-play-reset-space-below)+--spacing(10))]",
  },
} as const satisfies Record<
  ResetButtonPlacement,
  { panel: string; button: string }
>;

const RESET_BUTTON_SIZE_PX = 36;
const RESET_BUTTON_CLEARANCE_PX = 4;
// icon-touch は見える36pxの箱の外側にも44pxの押せる範囲を持つ。
const RESET_BUTTON_TOUCH_OUTSET_PX = 4;
// 例の横と下では盤面の押しと混同しない距離を取り、面の角では余白を利用する。
const RESET_BUTTON_BOARD_CLEARANCE_PX = 16;
const RESET_BUTTON_BOARD_MARGIN_PX =
  RESET_BUTTON_TOUCH_OUTSET_PX + RESET_BUTTON_BOARD_CLEARANCE_PX;

const PANEL_PADDING_BLOCK_PX = 32;
const RESET_BUTTON_PANEL_MARGIN_PX = 8;
/** 例の下の言葉の1行目の高さ（px、`HowToPlayExample` の言葉の置き場所の最小の高さ）。 */
const CAPTION_LINE_PX = 24;
// 通常の上余白32pxから引くと、面の上の縁から角のボタンと同じ16pxになる。
const RESET_BUTTON_ABOVE_FIGURE_PX = 16;

type Box = { left: number; right: number; top: number; bottom: number };

type ExampleBoxes = { captions: readonly Box[]; boards: readonly Box[] };

function overlaps(box: Box, examples: readonly Box[]): boolean {
  return examples.some(
    (example) =>
      example.right > example.left &&
      example.right > box.left &&
      example.left < box.right &&
      example.bottom > box.top &&
      example.top < box.bottom,
  );
}

function expand(box: Box, margin: number): Box {
  return {
    left: box.left - margin,
    right: box.right + margin,
    top: box.top - margin,
    bottom: box.bottom + margin,
  };
}

function isClearOfExamples(
  button: Box,
  side: "left" | "right",
  { captions, boards }: ExampleBoxes,
  keepsTouchClearance: boolean,
): boolean {
  const inward =
    side === "right"
      ? { ...button, left: button.left - RESET_BUTTON_CLEARANCE_PX }
      : { ...button, right: button.right + RESET_BUTTON_CLEARANCE_PX };
  return (
    !overlaps(inward, captions) &&
    !overlaps(
      keepsTouchClearance
        ? expand(button, RESET_BUTTON_BOARD_MARGIN_PX)
        : inward,
      boards,
    )
  );
}

function findResetButtonSpot(
  content: Box,
  figure: Box,
  caption: Box | null,
  boardBottom: number | null,
  examples: ExampleBoxes,
  keepsTouchClearance = true,
): ResetButtonSpot | null {
  const side =
    (figure.left + figure.right) / 2 < (content.left + content.right) / 2 - 1
      ? "left"
      : "right";
  const left =
    side === "right" ? content.right - RESET_BUTTON_SIZE_PX : content.left;
  const besideCaption =
    caption === null
      ? figure.bottom - RESET_BUTTON_SIZE_PX
      : caption.top +
        (Math.min(caption.bottom - caption.top, CAPTION_LINE_PX) -
          RESET_BUTTON_SIZE_PX) /
          2;
  const besideTop = figure.top - RESET_BUTTON_ABOVE_FIGURE_PX;
  const belowBoard =
    boardBottom === null ? [] : [boardBottom + RESET_BUTTON_BOARD_MARGIN_PX];
  // 少なくとも通常の面の余白があるとして、ボタンが面の縁に迫らない所を選ぶ。
  const top = [besideCaption, besideTop, ...belowBoard].find((candidate) => {
    const button = {
      left,
      right: left + RESET_BUTTON_SIZE_PX,
      top: candidate,
      bottom: candidate + RESET_BUTTON_SIZE_PX,
    };
    return (
      button.top >=
        content.top - PANEL_PADDING_BLOCK_PX + RESET_BUTTON_PANEL_MARGIN_PX &&
      button.bottom <=
        content.bottom +
          PANEL_PADDING_BLOCK_PX -
          RESET_BUTTON_PANEL_MARGIN_PX &&
      isClearOfExamples(button, side, examples, keepsTouchClearance)
    );
  });
  // 面の上の余白は配置で変わるので、余白によらない内側の上端から測る。
  return top === undefined
    ? null
    : { side, top: Math.round(top - content.top) };
}

function getCornerBox(
  content: Box,
  placement: "beside-caption" | "top-corner",
): Box {
  const top =
    placement === "beside-caption" ? content.bottom - 28 : content.top - 16;
  return {
    left: content.right - RESET_BUTTON_SIZE_PX - RESET_BUTTON_CLEARANCE_PX,
    right: content.right,
    top,
    bottom: top + RESET_BUTTON_SIZE_PX,
  };
}

function findResetButtonPosition(
  content: Box,
  examples: ExampleBoxes,
  exampleCount = 1,
): ResetButtonPosition {
  // 複数例では、最後の例だけを戻すボタンに見えないよう言葉の横を避ける。
  const corners =
    exampleCount > 1
      ? (["top-corner"] as const)
      : (["beside-caption", "top-corner"] as const);
  const corner = corners.find(
    (candidate) =>
      !overlaps(getCornerBox(content, candidate), [
        ...examples.captions,
        ...examples.boards,
      ]),
  );
  if (corner !== undefined) {
    return { placement: corner, spaceBelowPx: 0, belowBoard: false };
  }
  const buttonLeft = content.right - RESET_BUTTON_SIZE_PX;
  function inColumn(margin: number) {
    return (box: Box) =>
      box.right > box.left &&
      (exampleCount > 1 || box.right > buttonLeft - margin);
  }
  const captionSpace = Math.max(
    ...examples.captions
      .filter(inColumn(RESET_BUTTON_CLEARANCE_PX))
      .map(({ bottom }) => Math.ceil(bottom - content.bottom)),
  );
  // ボタンは、空ける高さの下に 4px 空けて置くので、盤面からは押せる範囲で 16px 離れるよう、その差を足す。
  const boardSpace = Math.max(
    ...examples.boards
      .filter(inColumn(RESET_BUTTON_BOARD_MARGIN_PX))
      .map(({ bottom }) =>
        Math.ceil(
          bottom -
            content.bottom +
            RESET_BUTTON_BOARD_MARGIN_PX -
            RESET_BUTTON_CLEARANCE_PX,
        ),
      ),
  );
  return {
    placement: "below-examples",
    spaceBelowPx: Math.max(0, captionSpace, boardSpace),
    belowBoard: boardSpace >= captionSpace,
  };
}

// display: contents などの例を包む要素には矩形がないことがあるため、図を分けて測る。
function listExampleParts(examples: HTMLElement): HTMLElement[] {
  return Array.from(examples.children).flatMap((child) => {
    if (!(child instanceof HTMLElement)) {
      return [];
    }
    const figures =
      child.tagName === "FIGURE"
        ? [child]
        : Array.from(child.querySelectorAll<HTMLElement>("figure"));
    if (figures.length === 0) {
      return [child];
    }
    return figures.flatMap((figure) =>
      Array.from(figure.children).filter(
        (part): part is HTMLElement => part instanceof HTMLElement,
      ),
    );
  });
}

// 幅いっぱいの言葉の置き場所ではなく文字と記号を測る。重ねて隠した言葉も入れ替え後に描かれるため含める。
function listCaptionInkBoxes(caption: HTMLElement): Box[] {
  const boxes: Box[] = Array.from(caption.querySelectorAll("*"))
    .filter((element) => element.childElementCount === 0)
    .map((element) => element.getBoundingClientRect());
  const texts = document.createTreeWalker(caption, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let text = texts.nextNode(); text !== null; text = texts.nextNode()) {
    if (typeof range.getBoundingClientRect !== "function") {
      break;
    }
    // 読み上げだけの言葉は幅 1px の箱で切って隠すので、字の矩形でなく箱の幅で見分ける。
    const holder = text.parentElement?.getBoundingClientRect();
    if (holder === undefined || holder.right - holder.left <= 1) {
      continue;
    }
    range.selectNodeContents(text);
    boxes.push(range.getBoundingClientRect());
  }
  return boxes.filter(({ left, right }) => right - left > 1);
}

/** 判定の下に添えるわけの行の高さ（px）。`text-supporting` の1行。 */
const VERDICT_REASON_LINE_PX = 20;

// 理由が現れたときにボタンを動かさないよう、表示前から理由行の領域を予約する。
function listVerdictReasonBoxes(caption: HTMLElement): Box[] {
  const { bottom } = caption.getBoundingClientRect();
  return Array.from(
    caption.querySelectorAll("[data-how-to-play-verdict]"),
    (verdict) => {
      const { left, right } = verdict.getBoundingClientRect();
      return {
        left,
        right,
        top: bottom,
        bottom: bottom + VERDICT_REASON_LINE_PX,
      };
    },
  );
}

function measureExampleBoxes(parts: readonly HTMLElement[]): ExampleBoxes {
  const captions: Box[] = [];
  const boards: Box[] = [];
  for (const part of parts) {
    if (part.tagName === "FIGCAPTION") {
      captions.push(
        ...listCaptionInkBoxes(part),
        ...listVerdictReasonBoxes(part),
      );
    } else {
      boards.push(part.getBoundingClientRect());
    }
  }
  return { captions, boards };
}

function hasExamplesSideBySide(figures: readonly Box[]): boolean {
  const measured = figures.filter(({ top, bottom }) => bottom > top);
  return measured.some((figure, index) =>
    measured
      .slice(index + 1)
      .some((other) => figure.top < other.bottom && other.top < figure.bottom),
  );
}

const initialResetButtonLayout: ResetButtonLayout = {
  placement: "beside-caption",
  spaceBelowPx: 0,
  belowBoard: false,
  spots: [],
};

function measureResetButtonLayout(
  content: HTMLElement,
  examples: HTMLElement,
): ResetButtonLayout {
  const contentBox = content.getBoundingClientRect();
  const exampleBoxes = measureExampleBoxes(listExampleParts(examples));
  const figures = Array.from(examples.querySelectorAll("figure"));
  const figureBoxes = figures.map((figure) => figure.getBoundingClientRect());
  const panelPosition = findResetButtonPosition(
    contentBox,
    exampleBoxes,
    figures.length,
  );
  if (hasExamplesSideBySide(figureBoxes)) {
    return { ...panelPosition, spots: [] };
  }
  const spots = figures.map((figure, index) => {
    const caption = figure.querySelector("figcaption");
    const figureBox = figureBoxes[index];
    const boardBottoms = Array.from(figure.children)
      .filter((part) => part.tagName !== "FIGCAPTION")
      .map((part) => part.getBoundingClientRect())
      .filter(({ top, bottom }) => bottom > top)
      .map(({ bottom }) => bottom);
    if (figureBox === undefined) {
      return null;
    }
    function findSpot(box: Box, keepsTouchClearance: boolean) {
      return findResetButtonSpot(
        contentBox,
        box,
        caption === null ? null : caption.getBoundingClientRect(),
        boardBottoms.length === 0 ? null : Math.max(...boardBottoms),
        exampleBoxes,
        keepsTouchClearance,
      );
    }
    return (
      findSpot(figureBox, true) ??
      (figures.length > 1 ? findSpot(figureBox, false) : null)
    );
  });
  if (spots.length > 0 && spots.every((spot) => spot !== null)) {
    return {
      placement: "beside-example",
      spaceBelowPx: 0,
      belowBoard: false,
      spots,
    };
  }
  return { ...panelPosition, spots };
}

function isSameLayout(left: ResetButtonLayout, right: ResetButtonLayout) {
  return (
    left.placement === right.placement &&
    left.spaceBelowPx === right.spaceBelowPx &&
    left.belowBoard === right.belowBoard &&
    left.spots.length === right.spots.length &&
    left.spots.every((spot, index) => {
      const other = right.spots[index];
      return spot === null || other === null || other === undefined
        ? spot === (other ?? null)
        : spot.side === other.side && spot.top === other.top;
    })
  );
}

type ReportChange = (exampleId: string, changed: boolean) => void;

const ReportChangeContext = createContext<ReportChange | null>(null);

// 操作後の姿を、その操作のイベント内で報告する。図の位置を同じ操作から取得するため。
export function useReportHowToPlayExampleChange(): (changed: boolean) => void {
  const report = useContext(ReportChangeContext);
  const exampleId = useId();
  return (changed) => report?.(exampleId, changed);
}

const PanelElementContext = createContext<RefObject<HTMLElement | null> | null>(
  null,
);

// 地が面の中の例に合わせて描けるよう、面の要素を渡す。
export function useHowToPlayExamplePanelElement(): RefObject<HTMLElement | null> | null {
  return useContext(PanelElementContext);
}

type ChangedExample = { exampleId: string; figure: number | null };

export function HowToPlayExamplePanel({
  children,
  arrangement = "side-by-side",
  resettable = false,
  ground,
}: HowToPlayExamplePanelProps) {
  const [generation, setGeneration] = useState(0);
  const [changedExamples, setChangedExamples] = useState<
    readonly ChangedExample[]
  >([]);
  const [resetButtonLayout, setResetButtonLayout] = useState<ResetButtonLayout>(
    initialResetButtonLayout,
  );
  const operatedFigureRef = useRef<number | null>(null);
  const figureBeforePointerRef = useRef<number | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const examplesRef = useRef<HTMLDivElement>(null);

  // 例と面の大きさは描いた後にしか分からないので、描いた矩形を測ってボタンの置き場所を決める。
  useLayoutEffect(() => {
    const content = contentRef.current;
    const examples = examplesRef.current;
    if (!resettable || content === null || examples === null) {
      return;
    }
    const resizes =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    function measure() {
      if (content === null || examples === null) {
        return;
      }
      const next = measureResetButtonLayout(content, examples);
      setResetButtonLayout((current) =>
        isSameLayout(current, next) ? current : next,
      );
    }
    function watchParts() {
      if (resizes === null || content === null || examples === null) {
        return;
      }
      resizes.disconnect();
      resizes.observe(content);
      for (const part of listExampleParts(examples)) {
        resizes.observe(part);
      }
    }
    watchParts();
    measure();
    const mutations = new MutationObserver(() => {
      watchParts();
      measure();
    });
    mutations.observe(examples, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => {
      mutations.disconnect();
      resizes?.disconnect();
    };
  }, [resettable]);

  // 例は押した手の中で知らせるので、知らせた時に覚えている図が、その手で操作した図になる。
  const reportChange = useCallback<ReportChange>((exampleId, changed) => {
    const operatedFigure = operatedFigureRef.current;
    setChangedExamples((current) => {
      const index = current.findIndex(
        (example) => example.exampleId === exampleId,
      );
      const others = current.filter((_, other) => other !== index);
      if (!changed) {
        return index < 0 ? current : others;
      }
      // 図の外の入力を操作した場合は、前に操作した図の位置を保つ。
      const figure = operatedFigure ?? current[index]?.figure ?? null;
      return index === current.length - 1 && current[index]?.figure === figure
        ? current
        : [...others, { exampleId, figure }];
    });
  }, []);

  function reset() {
    setGeneration((current) => current + 1);
    setChangedExamples([]);
  }

  function findFigure(target: EventTarget): number | null {
    const examples = examplesRef.current;
    const figure = target instanceof Element ? target.closest("figure") : null;
    if (examples === null || figure === null) {
      return null;
    }
    const index = Array.from(examples.querySelectorAll("figure")).indexOf(
      figure,
    );
    return index < 0 ? null : index;
  }

  function noteOperatedFigure(event: SyntheticEvent) {
    operatedFigureRef.current =
      findFigure(event.target) ?? operatedFigureRef.current;
  }
  function notePointerDown(event: SyntheticEvent) {
    figureBeforePointerRef.current = operatedFigureRef.current;
    noteOperatedFigure(event);
  }
  function forgetCancelledPointer() {
    operatedFigureRef.current = figureBeforePointerRef.current;
  }
  function noteKeyDown(event: KeyboardEvent) {
    if (event.key !== "Tab") {
      noteOperatedFigure(event);
    }
  }

  const placement = placementClassNames[resetButtonLayout.placement];
  const changedFigure = changedExamples.at(-1)?.figure ?? null;
  const spot =
    (changedFigure === null ? null : resetButtonLayout.spots[changedFigure]) ??
    (resetButtonLayout.placement === "beside-example"
      ? (resetButtonLayout.spots[0] ?? null)
      : null);
  return (
    <div
      ref={panelRef}
      data-reset-button-placement={
        resettable ? resetButtonLayout.placement : undefined
      }
      data-reset-button-below-board={
        resettable && resetButtonLayout.belowBoard ? "" : undefined
      }
      className={cn(
        // 例は押したり運んだりして触る物なので、マウスで運ぶ間や長押しで、例の文字と判定の言葉を選ばない。
        "relative select-none rounded-lg px-4 [-webkit-touch-callout:none]",
        // 地は面の中身の下に敷くので、地を渡した面だけを重なりの単位にする。
        ground === undefined ? "bg-muted" : "isolate",
        placement.panel,
      )}
      style={
        {
          "--how-to-play-reset-space-below": `${resetButtonLayout.spaceBelowPx}px`,
        } as CSSProperties
      }
    >
      {ground === undefined ? null : (
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 overflow-hidden rounded-lg"
        >
          <PanelElementContext value={panelRef}>{ground}</PanelElementContext>
        </div>
      )}
      <div ref={contentRef} className="@container relative">
        <div
          ref={examplesRef}
          className={arrangementClassNames[arrangement]}
          // 子が変更を報告する前に操作した図を記録するため、捕まえる段で受ける。
          onPointerDownCapture={resettable ? notePointerDown : undefined}
          onPointerCancelCapture={
            resettable ? forgetCancelledPointer : undefined
          }
          onClickCapture={resettable ? noteOperatedFigure : undefined}
          onKeyDownCapture={resettable ? noteKeyDown : undefined}
        >
          <ReportChangeContext value={reportChange}>
            <Fragment key={generation}>{children}</Fragment>
          </ReportChangeContext>
        </div>
        {resettable ? (
          <span
            data-reset-button-side={spot?.side}
            className={cn("absolute", spot === null && placement.button)}
            style={
              spot === null ? undefined : { top: spot.top, [spot.side]: 0 }
            }
          >
            <HowToPlayExampleResetButton
              changed={changedExamples.length > 0}
              onPress={reset}
            />
          </span>
        ) : null}
      </div>
    </div>
  );
}

export const _private = { findResetButtonPosition, findResetButtonSpot };
