import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { GamePictogram } from "@/components/GamePictogram";
import { HowToPlayPhrases } from "@/components/HowToPlayPhrases";
import { HowToPlayTutorialButton } from "@/components/HowToPlayTutorialButton";
import {
  createHowToPlayExampleSelections,
  HowToPlayExampleSelectionsContext,
} from "@/components/how-to-play-example-selection";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

/** 遊び方の見出しにする、ゲームの名前とピクトグラム。 */
export type HowToPlayGame = {
  name: string;
  pictogramSvg: string;
};

type HowToPlayOverlayProps = {
  open: boolean;
  game: HowToPlayGame;
  /** 何をするパズルかの一文。`/` で区切った文節の間でだけ折り返す。 */
  description: string;
  /**
   * 一文と組にして見せる、解き終えた盤面。置き場所をコンテナにし、広い画面では高さも渡す。
   * 盤面は、置き場所の幅と、高さから `--how-to-play-goal-below`（盤面の下にこの層が置くボタンの段の高さ）を除いた高さの、小さい方に合わせる。
   * 1列のときは `--how-to-play-goal-board-max` で盤面の縦横の大きさの上限も渡す。上限はタブの中身にも届く。
   */
  goal: ReactNode;
  /** ルールのタブの中身。ルールを1つずつ `HowToPlayRule` で並べる。 */
  rules: ReactNode;
  /** 操作のタブの中身。`HowToPlaySection` のまとまりで並べる。 */
  operations: ReactNode;
  /** 採点のタブの中身。効く点ごとの `HowToPlaySection` に `HowToPlayScoreRow` を並べる。 */
  scoring: ReactNode;
  onClose: () => void;
  /**
   * 渡すと、ゴールの盤面の下に、チュートリアルを始めるボタンを置く。
   * 1列のときは本文の幅いっぱいに置き、2列のときは盤面と同じ幅に置く。
   */
  onOpenTutorial?: () => void;
};

const tabs = [
  { value: "rules", label: "ルール" },
  { value: "operations", label: "操作" },
  { value: "scoring", label: "採点" },
] as const;

type HowToPlayTab = (typeof tabs)[number]["value"];

function isHowToPlayTab(value: string): value is HowToPlayTab {
  return tabs.some((candidate) => candidate.value === value);
}

/**
 * 表示していないタブと、狭い画面でルール以外のタブの間の左の列の隠し方。`display: none` にすると、中の CSS アニメーション
 * （置いた物が現れる・出た車が去るなど）が戻ったときに始めから流れ直すので、描いたまま見えなくし、読み上げと Tab の移動からも外す。
 * 流れから外して高さを取らず、中身は切って送る領域の高さに数えない。幅は表示しているときと同じにし、図の大きさを変えない。
 */
const hiddenPaneMaxLgClassName =
  "max-lg:invisible max-lg:absolute max-lg:inset-x-0 max-lg:top-0 max-lg:h-0 max-lg:overflow-hidden";

/**
 * タブの中身。広い画面では右の列で中身だけを送り、下にまだ見えていない中身がある間は、下端の 96px を地の色へ薄めて、
 * 続きがあると分かるようにする（最初の画面が面の下端でちょうど切れても、終わりに見えないようにする）。
 * 薄める高さは、中身の中のいちばん広い間（まとまりどうしの 64px）より高くし、どこで切れても薄めた所に中身がかかるようにする。
 */
const tabContentClassName =
  "@container isolate data-[state=inactive]:invisible data-[state=inactive]:absolute data-[state=inactive]:inset-x-0 data-[state=inactive]:top-0 data-[state=inactive]:h-0 data-[state=inactive]:overflow-hidden px-4 pt-6 pb-12 lg:col-start-2 lg:row-start-2 lg:min-h-0 lg:overflow-x-hidden lg:overflow-y-auto lg:px-0 lg:pt-8 lg:[clip-path:inset(0)] lg:data-[content-below]:[mask-image:linear-gradient(to_bottom,black_calc(100%-6rem),transparent)]";

/** 送る領域の下に、まだ見えていない中身があるか。送ったとき・領域か中身の大きさが変わったときに測り直す。 */
function useContentBelow(element: HTMLElement | null): boolean {
  const [contentBelow, setContentBelow] = useState(false);
  useEffect(() => {
    if (element === null) {
      return;
    }
    const scroller = element;
    function measure() {
      setContentBelow(
        scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 1,
      );
    }
    measure();
    scroller.addEventListener("scroll", measure, { passive: true });
    const resizes =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    resizes?.observe(scroller);
    if (scroller.firstElementChild !== null) {
      resizes?.observe(scroller.firstElementChild);
    }
    return () => {
      scroller.removeEventListener("scroll", measure);
      resizes?.disconnect();
    };
  }, [element]);
  return contentBelow;
}

function HowToPlayTabContent({
  value,
  children,
}: {
  value: HowToPlayTab;
  children: ReactNode;
}) {
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const contentBelow = useContentBelow(element);
  return (
    <TabsContent
      ref={setElement}
      value={value}
      forceMount
      data-content-below={contentBelow || undefined}
      className={tabContentClassName}
    >
      {children}
    </TabsContent>
  );
}

/**
 * 遊び方の全画面の層。チュートリアルと同じく、上の帯にピクトグラムと名前、閉じるを置く。
 * 帯の下に「ルール」「操作」「採点」のタブを置き、タブを切り替えても帯とタブは動かさず、中身だけを送る。
 * タブの中身は開いている間ずっと保ち、触った例やゴールの盤面の移り変わりを、タブを行き来してもやり直さず、済んだ動きも流し直さない。
 * 広い画面では、何をするパズルかとゴールの盤面を左の列に留め、右の列（読みやすい幅に絞る）でタブを読む。
 * 狭い画面では1列にし、それらをルールのタブの先頭に置く。どちらの画面でも1つだけ描き、置き場所を格子で替える。
 * 狭い画面では、タブの列を上に留めたまま中身全体を1つの領域で送り、タブを替えたら先頭から見せる。
 * 広い画面では、右の列のタブの中身だけを送り、下に続きがある間は下端を薄める。
 * チュートリアルのあるゲームでは、帯ではなくゴールの盤面の下に、チュートリアルを始めるボタンを置く。
 * 1列のときは、盤面とボタンの列を本文の幅いっぱいにして盤面を中央に置き、ボタンを本文の幅いっぱいにする。
 * 2列のときは、列を盤面の幅にして、ボタンを盤面と同じ幅にする。
 * 広い画面では、左の列を送らずに、一文・ゴールの盤面・ボタンを列の高さに収める。
 * 開くたびにルールのタブから始める。触った例は、開いている間だけ保つ。
 * 図が置き場所の幅に合わせて大きさを決められるよう、中身の領域をコンテナにする。
 * 中身を送る領域は、送る範囲の外へ描く物を切る。画面の座標で描く動き（`position: fixed`）は送る領域の overflow で切られないので、
 * `clip-path` で切り、帯とタブの上に描かれないようにする。
 * 狭い画面では、フォーカスなどで送って見せる要素が上に留めたタブの列の下に隠れないよう、送る領域の上端にタブの列の高さの余白を取る。
 * 文節で折り返す文は、最後の行に1文節だけが残りにくい組み方にする。
 * 触れる例が物を選んでいる間は、Esc で層を閉じずに例の選びを解く。選んでいる物が無ければ、Esc で層を閉じる。
 */
export function HowToPlayOverlay({
  open,
  game,
  description,
  goal,
  rules,
  operations,
  scoring,
  onClose,
  onOpenTutorial,
}: HowToPlayOverlayProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<HowToPlayTab>("rules");
  const [shownOpen, setShownOpen] = useState(open);
  const [exampleSelections] = useState(createHowToPlayExampleSelections);

  // 閉じる間は消えていく中身を替えないよう、ルールのタブへは閉じるときではなく開くときに戻す。
  if (open !== shownOpen) {
    setShownOpen(open);
    if (open) {
      setTab("rules");
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      onClose();
    }
  }

  // 開いた直後に閉じるボタンへフォーカスを入れると、その枠が帯の右上に大きく出るので、見出しへ置く。
  // 見出しは押す所ではないので枠を出さず、Tab で閉じるボタンへ進める。
  function handleOpenAutoFocus(event: Event) {
    event.preventDefault();
    titleRef.current?.focus();
  }

  function handleEscapeKeyDown(event: KeyboardEvent) {
    if (exampleSelections.cancelAll()) {
      event.preventDefault();
    }
  }

  function handleTabChange(value: string) {
    if (!isHowToPlayTab(value)) {
      return;
    }
    setTab(value);
    if (scrollerRef.current !== null) {
      scrollerRef.current.scrollTop = 0;
    }
  }

  const purpose = (
    // 一文は、帯の名前とルールの一文より退かせ、どの幅でも普通の太さの本文にする。
    // 広い画面では、一文と盤面の間を右のルールの一文と面の間と同じにし、ゴールの盤面の上端を右の最初の面の上端にそろえる。
    <div className="flex flex-col gap-6 lg:h-full lg:gap-3">
      <p className="text-balance text-body">
        <HowToPlayPhrases text={description} />
      </p>
      {/* 盤面の縁を本文と面の端にそろえるよう、盤面の置き場所を盤面に渡す。広い画面では残りの高さも渡す。 */}
      {/* 1列のときは列を本文の幅いっぱいにして盤面を中央に置き、2列のときは列を盤面の幅にする。ボタンは列の幅いっぱいに置く。 */}
      <div
        className={cn(
          "@container lg:min-h-0 lg:flex-1 lg:[container-type:size]",
          onOpenTutorial && "[--how-to-play-goal-below:--spacing(14)]",
        )}
      >
        <div className="flex w-full flex-col gap-3 lg:w-fit lg:max-w-full">
          <div className="flex justify-center">{goal}</div>
          {onOpenTutorial ? (
            <HowToPlayTutorialButton onOpenTutorial={onOpenTutorial} />
          ) : null}
        </div>
      </div>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        presentation="full-screen"
        showCloseButton={false}
        onOpenAutoFocus={handleOpenAutoFocus}
        onEscapeKeyDown={handleEscapeKeyDown}
      >
        <HowToPlayExampleSelectionsContext value={exampleSelections}>
          <div className="flex min-h-0 flex-1 flex-col text-pretty [text-spacing-trim:trim-start]">
            {/* 帯の左右の端を、中身の格子の左右の端にそろえる。 */}
            <header className="mx-auto flex min-h-14 w-full max-w-7xl shrink-0 items-center gap-2 px-4 pt-2 lg:px-8">
              <span className="size-8 shrink-0">
                <GamePictogram svg={game.pictogramSvg} />
              </span>
              <DialogTitle ref={titleRef} tabIndex={-1} size="banner">
                {game.name}
                <span className="sr-only">の遊び方</span>
              </DialogTitle>
              <DialogDescription className="sr-only">
                {description.replaceAll("/", "")}
              </DialogDescription>
              {/* 閉じるの×の字面の右端を、タブの列の右端にそろえる。 */}
              <div className="ml-auto -me-4 flex shrink-0">
                <DialogClose asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    aria-label="閉じる"
                  >
                    <X />
                  </Button>
                </DialogClose>
              </div>
            </header>

            <Tabs
              value={tab}
              onValueChange={handleTabChange}
              className="min-h-0 w-full flex-1 gap-0"
            >
              {/* 1列のときは、開いた画面に最初のルールの見出しがのぞくよう、ゴールの盤面の縦横の大きさの上限を渡す。小さい画面でも幅の7割より小さくしない。 */}
              {/* 上限はタブの中身にも渡し、例の盤面をゴールの盤面より大きくしないときに使えるようにする。 */}
              <div
                ref={scrollerRef}
                className="relative mx-auto grid min-h-0 w-full max-w-7xl flex-1 grid-cols-1 max-lg:[--how-to-play-goal-board-max:max(calc(100svh-24rem),70vw)] content-start scroll-pt-11 overflow-x-hidden overflow-y-auto [clip-path:inset(0)] lg:grid-cols-[minmax(0,1fr)_--spacing(160)] lg:grid-rows-[auto_minmax(0,1fr)] lg:content-stretch lg:gap-x-12 lg:overflow-hidden lg:px-8"
              >
                {/* 左の列の一文の上端を、右の最初のルールの一文の上端にそろえるため、タブの列の高さを決めておく。 */}
                {/* タブを列の下端に寄せ、選んだタブの下線（2px）の下端を区切り線（1px）の下端にそろえて、区切り線に重ねる。 */}
                {/* 下線はタブの枠（1px）の内側の下端から 5px 下、つまりタブの下端から 4px 下に引かれるので、タブの下に区切り線を除いて 3px を空ける。 */}
                <div className="sticky top-0 z-10 flex h-11 items-end border-b-(length:--border-width-normal) bg-background px-4 pb-[3px] lg:static lg:col-start-2 lg:row-start-1 lg:px-0">
                  <TabsList variant="line" layout="section">
                    {tabs.map(({ value, label }) => (
                      <TabsTrigger key={value} value={value}>
                        {label}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </div>
                {/* 広い画面では、左の列をタブの列の高さから始めずに盤面へ高さを残し、一文の上端だけを、タブの列（h-11）と中身の上の余白（pt-8）の分下げて、右の最初のルールの一文の上端にそろえる。 */}
                <div
                  className={cn(
                    "isolate px-4 pt-6 pb-6 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:min-h-0 lg:px-0 lg:pt-[calc(--spacing(11)+--spacing(8))] lg:pb-8",
                    tab !== "rules" && hiddenPaneMaxLgClassName,
                  )}
                >
                  {purpose}
                </div>
                <HowToPlayTabContent value="rules">
                  <div className="space-y-12">{rules}</div>
                </HowToPlayTabContent>
                {/* 操作と採点は見出しを付けたまとまりで並べるので、まとまりどうしの間を、まとまりの中の項目の間より大きく空ける。 */}
                <HowToPlayTabContent value="operations">
                  <div className="space-y-16">{operations}</div>
                </HowToPlayTabContent>
                <HowToPlayTabContent value="scoring">
                  <div className="space-y-16">{scoring}</div>
                </HowToPlayTabContent>
              </div>
            </Tabs>
          </div>
        </HowToPlayExampleSelectionsContext>
      </DialogContent>
    </Dialog>
  );
}
