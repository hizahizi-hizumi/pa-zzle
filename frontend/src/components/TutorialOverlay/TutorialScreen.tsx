import { X } from "lucide-react";
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  type Ref,
  type RefObject,
  useCallback,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { GamePictogram } from "@/components/GamePictogram";
import { TutorialFocusScrim } from "@/components/TutorialOverlay/TutorialFocusScrim";
import { TUTORIAL_SPOTLIGHT_ATTRIBUTE } from "@/components/TutorialSpotlight";
import { Button } from "@/components/ui/button";
import {
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { type DifficultyLevel, getDifficultyLabel } from "@/games/difficulty";
import type { TutorialIntro, TutorialMessage } from "@/games/tutorial";
import {
  MOTION_DURATION_MS,
  MOTION_EASING,
  prefersReducedMotion,
} from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * - `current`: 今の手順で示しているルール。
 */
export type TutorialRuleListItem = {
  id: string;
  label: string;
  earned: boolean;
  current: boolean;
};

/**
 * ゲームのホームから開いたときの、終えて遊び始める操作。
 * - `difficulty`: 始めるレベル。終えたときの操作の名前に出す。
 */
export type TutorialPlayStart = {
  difficulty: DifficultyLevel;
  onStart: () => void;
};

export type TutorialFinish =
  | { entry: "home"; difficulty: DifficultyLevel; onStartPlay: () => void }
  | { entry: "play"; onReturnToPlay: () => void };

/**
 * 導入で、盤面が見せる場面。
 * - `goal`: 解き終えた盤面。
 * - `start`: 解き終えた盤面から始めの盤面へ移り、始めの盤面を見せる。
 */
export type TutorialIntroScene = "goal" | "start";

/**
 * 導入のうち、盤面が受け持つ場面。
 * - `scene`: 今見せる場面。導入を終えた後は `null` で、解いている盤面を見せる。
 * - `playing`: 場面の動きを見せる間。盤面が見えるまでと、動きを終えた後は `false` で、場面の終わりの盤面を見せる。
 * - `onSceneEnd`: 場面の動きを終えたら呼ぶ。動かさずに見せる場面と、動きを減らす設定では、すぐ呼ぶ。
 * - `messageShown`: ルールと一言を出している。導入の終わりに、最初の手順の印を一言と同時に出すのに使う。
 */
export type TutorialBoardIntro = {
  scene: TutorialIntroScene | null;
  playing: boolean;
  onSceneEnd: () => void;
  messageShown: boolean;
};

type TutorialScreenProps = {
  title: string;
  /** パズル選択と同じピクトグラム。 */
  pictogramSvg: string;
  intro: TutorialIntro;
  rules: readonly TutorialRuleListItem[];
  message: TutorialMessage;
  /** 導入を見せている間。もう一度始めたときも導入から始まる。 */
  introducing: boolean;
  completed: boolean;
  /** 手を引いている間。 */
  guiding: boolean;
  finish: TutorialFinish;
  /** 盤面の大きさは盤面の側が、この領域の大きさから決める。 */
  renderBoard: (intro: TutorialBoardIntro) => ReactNode;
  staticIntroScenes?: readonly TutorialIntroScene[];
  /** 開いたときに導入を始める段。どの段からも、名前を真ん中に出したまま始める。 */
  initialIntroStage?: TutorialInitialIntroStage;
  onIntroEnd: () => void;
  onRestart: () => void;
  /** 画面そのもの。開いたときのフォーカスを置く。 */
  ref?: Ref<HTMLDivElement>;
};

/**
 * 導入の段。開いたときは `initialIntroStage` から、もう一度始めたときは `start` から進む。
 * - `name`: 上部の領域の中央に、ピクトグラムと名前を大きく、その下に何をするパズルかの一文を出す。
 * - `goalAppearing`: その下に、解き終えた盤面とゴールの一言を出す。
 * - `goal`: 解き終えた盤面の動きを盤面に任せ、終えたら「次へ」を待つ。
 * - `start`: 始めの盤面へ移る動きを盤面に任せ、始まりの一言を添えて、終えたら「次へ」を待つ。
 * - `header`: 名前を上部へ移し、移し終える頃にルールと一言を出す。
 * - `reveal`: 名前がもう上部にあるときに、ルールと一言を出す。
 * - `done`: 導入を終えた。
 */
type IntroStage =
  | "name"
  | "goalAppearing"
  | "goal"
  | "start"
  | "header"
  | "reveal"
  | "done";

type TutorialInitialIntroStage = Extract<IntroStage, "name" | "start">;

const NO_STATIC_INTRO_SCENES: readonly TutorialIntroScene[] = [];

const BOARD_APPEAR_AFTER_NAME_DELAY_MS = 300;
/** 盤面の領域を出す間。盤面を出す段の見せ方と同じ値。 */
const BOARD_APPEAR_MS = MOTION_DURATION_MS.slow;
/** 名前を上部へ移す間。ピクトグラムと名前は並んだまま一緒に動く。 */
const NAME_MOVE_MS = 400;
/** ルールと一言は、名前がその行を通り過ぎてから出す。 */
const REVEAL_AFTER_NAME_DELAY_MS = 350;
/** ルールと一言を出す間。`header` と `reveal` の見せ方と同じ値。 */
const REVEAL_MS = MOTION_DURATION_MS.slow;

/**
 * 段ごとの見せ方。
 * - `introNameClassName`: 導入の間に大きく見せる名前と、何をするパズルかの一文。名前を上部へ移すときに消す。
 * - `rulesClassName`: ルールと一言。導入を終えた後は動かさない。
 * - `boardAreaClassName`: 盤面の領域。
 * - `scene`: 盤面が見せる場面。
 * - `scenePlaying`: 盤面に場面の動きを任せている間。
 * - `captionScene`: 盤面の下に、どの場面の一言を添えるか。
 * - `captionClassName`: 盤面の下の一言。
 * - `nextButtonClassName`: 盤面の下の「次へ」。導入を終える段では、一言と一緒に消す。
 */
const introStageViews = {
  name: {
    introNameClassName:
      "animate-in fade-in-0 duration-(--duration-slow) ease-(--ease-enter) motion-reduce:animate-none",
    rulesClassName: "opacity-0",
    boardAreaClassName: "opacity-0",
    scene: "goal",
    scenePlaying: false,
    captionScene: null,
    captionClassName: "",
    nextButtonClassName: "",
  },
  goalAppearing: {
    introNameClassName: "",
    rulesClassName: "opacity-0",
    boardAreaClassName:
      "animate-in fade-in-0 duration-(--duration-slow) ease-(--ease-enter) motion-reduce:animate-none",
    scene: "goal",
    scenePlaying: false,
    captionScene: "goal",
    captionClassName:
      "animate-in fade-in-0 duration-(--duration-slow) ease-(--ease-enter) motion-reduce:animate-none",
    nextButtonClassName: "",
  },
  goal: {
    introNameClassName: "",
    rulesClassName: "opacity-0",
    boardAreaClassName: "",
    scene: "goal",
    scenePlaying: true,
    captionScene: "goal",
    captionClassName: "",
    nextButtonClassName: "",
  },
  start: {
    introNameClassName: "",
    rulesClassName: "opacity-0",
    boardAreaClassName: "",
    scene: "start",
    scenePlaying: true,
    captionScene: "start",
    captionClassName:
      "animate-in fade-in-0 slide-in-from-bottom-1 duration-(--duration-slow) ease-(--ease-enter) motion-reduce:animate-none",
    nextButtonClassName: "",
  },
  header: {
    introNameClassName:
      "animate-out fade-out-0 duration-(--duration-slow) fill-mode-forwards ease-(--ease-exit)",
    rulesClassName:
      "animate-in fade-in-0 slide-in-from-bottom-1 duration-(--duration-slow) fill-mode-backwards ease-(--ease-enter)",
    boardAreaClassName: "",
    scene: null,
    scenePlaying: false,
    captionScene: "start",
    captionClassName:
      "animate-out fade-out-0 duration-(--duration-slow) fill-mode-forwards ease-(--ease-exit)",
    nextButtonClassName:
      "animate-out fade-out-0 duration-(--duration-slow) fill-mode-forwards ease-(--ease-exit)",
  },
  reveal: {
    introNameClassName: "",
    rulesClassName:
      "animate-in fade-in-0 slide-in-from-bottom-1 duration-(--duration-slow) ease-(--ease-enter)",
    boardAreaClassName: "",
    scene: null,
    scenePlaying: false,
    captionScene: null,
    captionClassName: "",
    nextButtonClassName:
      "animate-out fade-out-0 duration-(--duration-slow) fill-mode-forwards ease-(--ease-exit)",
  },
  done: {
    introNameClassName: "",
    rulesClassName: "",
    boardAreaClassName: "",
    scene: null,
    scenePlaying: false,
    captionScene: null,
    captionClassName: "",
    nextButtonClassName: "",
  },
} as const satisfies Record<
  IntroStage,
  {
    introNameClassName: string;
    rulesClassName: string;
    boardAreaClassName: string;
    scene: TutorialIntroScene | null;
    scenePlaying: boolean;
    captionScene: TutorialIntroScene | null;
    captionClassName: string;
    nextButtonClassName: string;
  }
>;

function getFinishLabel(finish: TutorialFinish): string {
  switch (finish.entry) {
    case "home":
      return `${getDifficultyLabel(finish.difficulty)}を遊ぶ`;
    case "play":
      return "プレイに戻る";
  }
}

/**
 * 導入を動きで見せられるか。動きを減らす設定か、動きを描けない環境では、
 * 同じ段を動かさずに切り替え、どの段の止まった画面でも伝えることが分かるようにする。
 */
function canAnimateIntro(elements: readonly (HTMLElement | null)[]): boolean {
  return (
    !prefersReducedMotion() &&
    elements.every((element) => typeof element?.animate === "function")
  );
}

function mergeRefs(
  inner: RefObject<HTMLDivElement | null>,
  outer: Ref<HTMLDivElement> | undefined,
): (element: HTMLDivElement | null) => void {
  return function setElement(element) {
    inner.current = element;
    if (typeof outer === "function") {
      outer(element);
    } else if (outer) {
      outer.current = element;
    }
  };
}

/**
 * 導入で大きく見せた名前の位置から、上部の名前の位置へ移す変形。
 * 上部の要素そのものを、導入の名前の位置に重ねた変形から動かし始める（FLIP）。
 */
function getMoveFromIntroName(
  target: HTMLElement,
  source: HTMLElement,
): string {
  const targetRect = target.getBoundingClientRect();
  const sourceRect = source.getBoundingClientRect();
  const scale = sourceRect.width / targetRect.width;
  return `translate(${sourceRect.left - targetRect.left}px, ${sourceRect.top - targetRect.top}px) scale(${scale})`;
}

export function TutorialScreen({
  title,
  pictogramSvg,
  intro,
  rules,
  message,
  introducing,
  completed,
  guiding,
  finish,
  renderBoard,
  staticIntroScenes = NO_STATIC_INTRO_SCENES,
  initialIntroStage = "name",
  onIntroEnd,
  onRestart,
  ref,
}: TutorialScreenProps) {
  const [stage, setStage] = useState<IntroStage>(introducing ? "name" : "done");
  // 名前を上部の外で大きく見せている間。上部の名前は伏せ、大きな名前の下に何をするパズルかの一文を出す。
  const [nameCentered, setNameCentered] = useState(introducing);
  const rootRef = useRef<HTMLDivElement>(null);
  const pictogramRef = useRef<HTMLSpanElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const introPictogramRef = useRef<HTMLSpanElement>(null);
  const introTitleRef = useRef<HTMLSpanElement>(null);
  const nextButtonRef = useRef<HTMLButtonElement>(null);
  const animatedRef = useRef(false);
  const nameCenteredRef = useRef(nameCentered);
  const stageRef = useRef(stage);
  // 場面の終わりを一度だけ受け取るため、受け取った段を覚える。
  const endedStageRef = useRef<IntroStage | null>(null);
  const [sceneEnded, setSceneEnded] = useState(false);
  const [headerStageMessageShown, setHeaderStageMessageShown] = useState(false);
  const timersRef = useRef<number[]>([]);
  const animationsRef = useRef<Animation[]>([]);
  const onIntroEndRef = useRef(onIntroEnd);
  const introPlaying = stage !== "done";
  const scrimActive = guiding && !introPlaying && !completed;

  useLayoutEffect(() => {
    onIntroEndRef.current = onIntroEnd;
    stageRef.current = stage;
    nameCenteredRef.current = nameCentered;
  });

  const stopIntroMotion = useCallback(() => {
    for (const timer of timersRef.current) {
      window.clearTimeout(timer);
    }
    for (const animation of animationsRef.current) {
      animation.cancel();
    }
    timersRef.current = [];
    animationsRef.current = [];
    for (const element of [pictogramRef.current, titleRef.current]) {
      element?.style.removeProperty("transform");
      element?.style.removeProperty("transform-origin");
    }
  }, []);

  const changeStage = useCallback(
    (next: IntroStage) => {
      stageRef.current = next;
      const staticScene =
        (next === "goal" || next === "start") &&
        staticIntroScenes.includes(next);
      endedStageRef.current = staticScene ? next : null;
      setSceneEnded(staticScene);
      setHeaderStageMessageShown(false);
      setStage(next);
    },
    [staticIntroScenes],
  );

  const finishIntro = useCallback(() => {
    stopIntroMotion();
    setNameCentered(false);
    changeStage("done");
    onIntroEndRef.current();
  }, [changeStage, stopIntroMotion]);

  const schedule = useCallback((callback: () => void, delayMs: number) => {
    timersRef.current.push(window.setTimeout(callback, delayMs));
  }, []);

  const startOpeningIntro = useEffectEvent(() => {
    if (!introducing) {
      return;
    }

    const animated = canAnimateIntro([rootRef.current]);
    animatedRef.current = animated;
    if (initialIntroStage === "start") {
      changeStage("start");
      return;
    }
    if (!animated) {
      // 名前・一文・ゴールの盤面とその一言を、最初の止まった画面にそろえて見せる。
      changeStage("goal");
      return;
    }
    schedule(
      () => changeStage("goalAppearing"),
      BOARD_APPEAR_AFTER_NAME_DELAY_MS,
    );
    schedule(
      () => changeStage("goal"),
      BOARD_APPEAR_AFTER_NAME_DELAY_MS + BOARD_APPEAR_MS,
    );
  });

  // 開くたびにこの画面を作り直すので、作ったときに導入を始める。
  useLayoutEffect(() => {
    startOpeningIntro();
    return stopIntroMotion;
  }, [stopIntroMotion]);

  // 名前を上部へ戻し、ルールと一言を出してから手を引き始める。動かさないときは、そのまま切り替える。
  const finishScenes = useCallback(() => {
    if (!animatedRef.current) {
      finishIntro();
      return;
    }
    if (!nameCenteredRef.current) {
      changeStage("reveal");
      schedule(finishIntro, REVEAL_MS);
      return;
    }
    // 大きな名前の位置は、開く動きが終わった今測る。
    const moves = [
      [pictogramRef.current, introPictogramRef.current],
      [titleRef.current, introTitleRef.current],
    ].flatMap(([element, source]) =>
      element && source
        ? [[element, getMoveFromIntroName(element, source)] as const]
        : [],
    );
    changeStage("header");
    schedule(
      () => setHeaderStageMessageShown(true),
      REVEAL_AFTER_NAME_DELAY_MS,
    );
    for (const [element, transform] of moves) {
      element.style.transformOrigin = "0 0";
      animationsRef.current.push(
        element.animate([{ transform }, { transform: "none" }], {
          duration: NAME_MOVE_MS,
          easing: MOTION_EASING.standard,
          fill: "backwards",
        }),
      );
    }
    schedule(
      finishIntro,
      Math.max(NAME_MOVE_MS, REVEAL_AFTER_NAME_DELAY_MS + REVEAL_MS),
    );
  }, [changeStage, finishIntro, schedule]);

  const handleSceneEnd = useCallback(() => {
    const current = stageRef.current;
    if (
      (current !== "goal" && current !== "start") ||
      endedStageRef.current === current
    ) {
      return;
    }
    endedStageRef.current = current;
    setSceneEnded(true);
  }, []);

  function showNextScene(): void {
    const current = stageRef.current;
    stopIntroMotion();
    switch (current) {
      case "name":
      case "goalAppearing":
        changeStage("goal");
        return;
      case "goal":
        changeStage("start");
        return;
      case "start":
        finishScenes();
        return;
      case "header":
      case "reveal":
        finishIntro();
        return;
      case "done":
        return;
    }
  }

  function isOnNextButton(target: EventTarget): boolean {
    return target instanceof Node && !!nextButtonRef.current?.contains(target);
  }

  /**
   * 今の段の動きを終えて、その段の終わりの画面を見せる。終える動きが無ければ何もせず `false` を返す。
   */
  function finishStageMotion(): boolean {
    const current = stageRef.current;
    switch (current) {
      case "name":
      case "goalAppearing":
        stopIntroMotion();
        changeStage("goal");
        endScene("goal");
        return true;
      case "goal":
      case "start":
        if (endedStageRef.current === current) {
          return false;
        }
        endScene(current);
        return true;
      case "header":
      case "reveal":
        finishIntro();
        return true;
      case "done":
        return false;
    }
  }

  function endScene(scene: IntroStage): void {
    endedStageRef.current = scene;
    setSceneEnded(true);
  }

  function handlePointerDownCapture(event: ReactPointerEvent): void {
    if (introPlaying && !isOnNextButton(event.target)) {
      finishStageMotion();
    }
  }

  function handleKeyDownCapture(event: ReactKeyboardEvent): void {
    if (!introPlaying || event.key === "Escape" || event.key === "Tab") {
      return;
    }
    // 「次へ」を押すキーは、今の段の動きを終えさせずに「次へ」に任せる。
    if (
      isOnNextButton(event.target) &&
      (event.key === "Enter" || event.key === " ")
    ) {
      return;
    }
    // 動きを終えるキーで、閉じるボタンなどを押さないようにする。
    if (finishStageMotion()) {
      event.preventDefault();
    }
  }

  // もう一度始めるときは、名前はもう上部にあるので、盤面を始めの盤面へ戻すところから見せる。
  function handleRestart(): void {
    stopIntroMotion();
    animatedRef.current = canAnimateIntro([rootRef.current]);
    onRestart();
    changeStage("start");
  }

  function handleFinish(): void {
    if (finish.entry === "home") {
      finish.onStartPlay();
    } else {
      finish.onReturnToPlay();
    }
  }

  const stageView = introStageViews[stage];
  const rulesStyle =
    stage === "header"
      ? { animationDelay: `${REVEAL_AFTER_NAME_DELAY_MS}ms` }
      : undefined;
  // 名前を大きく見せている間は上部の名前を伏せ、上部へ移す段で大きな名前の位置から動かして見せる。
  const headerNameHidden = nameCentered && stage !== "header";
  const caption =
    stageView.captionScene === "goal"
      ? intro.goalCaption
      : stageView.captionScene === "start"
        ? (intro.startCaption ?? null)
        : null;
  return (
    <div
      ref={mergeRefs(rootRef, ref)}
      tabIndex={-1}
      className="relative flex min-h-0 flex-1 flex-col outline-none"
      onPointerDownCapture={handlePointerDownCapture}
      onKeyDownCapture={handleKeyDownCapture}
    >
      <DialogDescription className="sr-only">チュートリアル</DialogDescription>
      <div className="relative flex shrink-0 flex-col">
        <header className="flex min-h-14 shrink-0 items-center gap-2 pt-2 pr-3 pl-4">
          <span
            ref={pictogramRef}
            className={cn("size-8 shrink-0", headerNameHidden && "opacity-0")}
          >
            <GamePictogram svg={pictogramSvg} />
          </span>
          <DialogTitle
            ref={titleRef}
            className={cn(
              "min-w-0 truncate text-play-context",
              headerNameHidden && "opacity-0",
            )}
          >
            {title}
          </DialogTitle>
          {/* 名前の箱を文字の幅に保ち、導入で名前だけを動かせるようにするため、閉じるボタンを右端へ寄せる。 */}
          <div className="ml-auto flex shrink-0">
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
        <ul
          aria-label="ルール"
          className={cn(
            "flex min-h-6 shrink-0 flex-wrap items-center gap-x-4 gap-y-1 px-4 text-supporting",
            stageView.rulesClassName,
          )}
          style={rulesStyle}
        >
          {rules.map(function renderRule(rule) {
            return (
              <li key={rule.id} className="flex">
                {rule.earned ? (
                  // 手に入れた瞬間だけ現れる動きを付けるため、伏せたルールと別の要素にして作り直す。
                  <span
                    key="earned"
                    aria-current={rule.current ? "step" : undefined}
                    className={cn(
                      "flex animate-in items-center fade-in-0 zoom-in-75 duration-(--duration-slow) ease-(--ease-enter) motion-reduce:animate-none",
                      rule.current
                        ? "text-foreground"
                        : "text-muted-foreground",
                    )}
                  >
                    {/* 今のルールだけ太くしても並びがずれないよう、太い字の幅を先に取っておく。 */}
                    <span
                      data-label={rule.label}
                      className={cn(
                        "inline-flex flex-col after:invisible after:h-0 after:overflow-hidden after:font-semibold after:content-[attr(data-label)]",
                        rule.current && "font-semibold",
                      )}
                    >
                      {rule.label}
                    </span>
                  </span>
                ) : (
                  // 手に入れたときに並びの折り返しが変わって下の盤面が動かないよう、伏せている間も、手に入れた後の太い字の幅を取っておく。
                  <span key="hidden" className="relative flex items-center">
                    <span
                      aria-hidden="true"
                      data-label={rule.label}
                      className="invisible font-semibold after:content-[attr(data-label)]"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 h-1 rounded-full bg-muted-foreground/20"
                    />
                    <span className="sr-only">まだ出ていないルール</span>
                  </span>
                )}
              </li>
            );
          })}
        </ul>

        {/*
          一言が差し替わっても盤面が上下に動かないよう、見出し2行と補足1行、または見出し1行と補足2行が、ルールの行から離れて収まる高さに固定する。
          上から詰めて、補足の行数で見出しの位置を動かさない。
        */}
        <div
          aria-live="polite"
          className={cn(
            "flex h-28 shrink-0 flex-col items-center justify-start px-4 pt-1",
            stageView.rulesClassName,
          )}
          style={rulesStyle}
        >
          {/*
            一言は補助面（muted）に載せ、どの段でも同じ面として見せる。手を引く間は、盤面の物と同じく、その面を元の形のまま覆いから抜く。
            まとまりは背景差だけで示し、枠と影は重ねない。補足が無いときは空の行を置かず、面を文字のある所だけにする。
          */}
          <p
            key={`${message.headline}\n${message.detail ?? ""}`}
            {...{ [TUTORIAL_SPOTLIGHT_ATTRIBUTE]: "" }}
            className="flex animate-in flex-col items-center gap-0.5 rounded-md bg-muted p-3 text-balance text-center duration-(--duration-normal) ease-(--ease-enter) fade-in-0 whitespace-pre-line [word-break:auto-phrase] motion-reduce:animate-none"
          >
            <span className="text-heading">{message.headline}</span>
            {message.detail && (
              <span className="text-muted-foreground text-supporting">
                {message.detail}
              </span>
            )}
          </p>
        </div>

        {/* 導入の間だけ、見出しの行より下（閉じるボタンと重ならない所）に、名前を大きく、その下に何をするパズルかの一文を並べる。 */}
        {nameCentered && (
          <div
            className={cn(
              "pointer-events-none absolute inset-x-0 top-14 bottom-0 flex flex-col items-center justify-center gap-3 px-6",
              stageView.introNameClassName,
            )}
          >
            {/* 上部の名前と同じ並びを1.5倍に見せる。大きさは見た目だけ変え、場所は拡大後の高さぶん空けておく。 */}
            <div
              aria-hidden="true"
              className={cn(
                "my-2 flex scale-150 items-center gap-2",
                stage === "header" && "invisible",
              )}
            >
              <span ref={introPictogramRef} className="size-8 shrink-0">
                <GamePictogram svg={pictogramSvg} />
              </span>
              <span ref={introTitleRef} className="text-play-context">
                {title}
              </span>
            </div>
            <p className="text-balance text-center text-body whitespace-pre-line [word-break:auto-phrase]">
              {intro.purpose}
            </p>
          </div>
        )}
      </div>

      <main
        inert={introPlaying}
        className={cn(
          "flex min-h-0 flex-1 items-start justify-center px-4 pt-4 pb-2 [container-type:size]",
          stageView.boardAreaClassName,
        )}
      >
        {renderBoard({
          scene: stageView.scene,
          playing: stageView.scenePlaying && !sceneEnded,
          onSceneEnd: handleSceneEnd,
          messageShown:
            stage === "done" ||
            stage === "reveal" ||
            (stage === "header" && headerStageMessageShown),
        })}
      </main>

      {/*
        高さを固定し、導入の場面が替わっても、終えたときのボタンが出ても盤面を動かさない。
        導入の間は一言の場所を2行ぶん取っておき、一言が出ても替わっても「次へ」を動かさない。
      */}
      <footer className="flex h-28 shrink-0 flex-col items-center justify-center gap-3 px-4">
        {introPlaying && (
          <div className="flex min-h-14 flex-col justify-end">
            {caption !== null && (
              <p
                key={caption}
                aria-live="polite"
                className={cn(
                  "text-balance text-center text-heading whitespace-pre-line [word-break:auto-phrase]",
                  stageView.captionClassName,
                )}
              >
                {caption}
              </p>
            )}
          </div>
        )}
        {introPlaying && (
          <span className={cn("flex", stageView.nextButtonClassName)}>
            <Button
              ref={nextButtonRef}
              type="button"
              size="lg"
              onClick={showNextScene}
            >
              次へ
            </Button>
          </span>
        )}
        {completed && (
          <div className="flex gap-2">
            <Button type="button" size="lg" onClick={handleFinish}>
              {getFinishLabel(finish)}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={handleRestart}
            >
              もう一度
            </Button>
          </div>
        )}
      </footer>

      <TutorialFocusScrim active={scrimActive} containerRef={rootRef} />
    </div>
  );
}
