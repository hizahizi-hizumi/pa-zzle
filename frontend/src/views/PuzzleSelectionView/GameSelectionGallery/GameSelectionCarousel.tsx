import type { PointerEvent, TouchEvent } from "react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { playCarouselMoveSound } from "@/components/app-decision-sound";
import type { DifficultyLevel } from "@/games/difficulty";
import { prefersReducedMotion } from "@/lib/motion";
import type { Path } from "@/router";
import { useFramedSheetPictures } from "@/views/PuzzleSelectionView/GameSelectionGallery/GameSelectionCarousel/framed-sheet-pictures";
import { GameSelectionSlide } from "@/views/PuzzleSelectionView/GameSelectionGallery/GameSelectionCarousel/GameSelectionSlide";
import type { GameSelectionSheetPreview } from "@/views/PuzzleSelectionView/GameSelectionGallery/game-selection-sheet-preview";

type GameSelectionCarouselProps = {
  games: readonly {
    name: string;
    pictogramSvg: string;
    pictogramShowcaseSvg?: string;
    sheetPreview?: GameSelectionSheetPreview;
    to: Path;
  }[];
  selectedIndex: number;
  continuation: { difficulty: DifficultyLevel; attemptedCount: number } | null;
  continuationId: string;
  colorsInGame: Path | null;
  isCovered: boolean;
  onSelect: (index: number) => void;
};

const MOUSE_DRAG_SLOP_PX = 6;

type MouseGesture = {
  pointerId: number;
  startX: number;
  startY: number;
  startScroll: number;
  dragged: boolean;
};

const LAP_COUNT = 15;
const MIDDLE_LAP = Math.floor(LAP_COUNT / 2);
const SCROLL_SETTLE_MS = 140;
const TOUCH_INTERRUPT_MS = 300;

function slideStep(scroller: HTMLDivElement): number {
  const first = scroller.firstElementChild as HTMLElement | null;
  const last = scroller.lastElementChild as HTMLElement | null;
  if (!first || !last || first === last) return 0;
  return (last.offsetLeft - first.offsetLeft) / (scroller.children.length - 1);
}

function centeredSlide(
  scroller: HTMLDivElement,
  scrollLeft = scroller.scrollLeft,
): number {
  const first = scroller.firstElementChild as HTMLElement | null;
  if (!first) return 0;
  const step = slideStep(scroller);
  if (step <= 0) return 0;
  const center = scrollLeft + scroller.clientWidth / 2;
  const firstCenter = first.offsetLeft + first.offsetWidth / 2;
  return Math.max(
    0,
    Math.min(
      scroller.children.length - 1,
      Math.round((center - firstCenter) / step),
    ),
  );
}

const slidesNearFocus = new WeakMap<HTMLDivElement, Set<number>>();

function clearVisualProximity(scroller: HTMLDivElement) {
  for (const index of slidesNearFocus.get(scroller) ?? []) {
    (scroller.children[index] as HTMLElement | undefined)?.style.removeProperty(
      "--proximity",
    );
  }
  slidesNearFocus.delete(scroller);
}

function updateVisualProximity(scroller: HTMLDivElement) {
  const children = scroller.children;
  const first = children[0] as HTMLElement | undefined;
  if (!first) return;
  if (children.length === 1) {
    first.style.setProperty("--proximity", "1.000");
    slidesNearFocus.set(scroller, new Set([0]));
    return;
  }
  const step = slideStep(scroller);
  if (step <= 0) return;
  const firstCenter = first.offsetLeft + first.offsetWidth / 2;
  const focus =
    (scroller.scrollLeft + scroller.clientWidth / 2 - firstCenter) / step;
  const middleLapFocus =
    focus + middleLapShift(Math.round(focus), children.length / LAP_COUNT);
  const near = new Set<number>();
  for (const center of [focus, middleLapFocus]) {
    for (let index = Math.floor(center); index <= Math.ceil(center); index++) {
      near.add(index);
    }
  }
  for (const index of new Set([
    ...near,
    ...(slidesNearFocus.get(scroller) ?? []),
  ])) {
    const child = children[index] as HTMLElement | undefined;
    if (!child) continue;
    const proximity = Math.max(
      0,
      1 - Math.abs(index - focus),
      1 - Math.abs(index - middleLapFocus),
    ).toFixed(3);
    if (child.style.getPropertyValue("--proximity") !== proximity) {
      child.style.setProperty("--proximity", proximity);
    }
  }
  slidesNearFocus.set(scroller, near);
}

function closestCopy(index: number, reference: number, count: number): number {
  if (count < 2) return index;
  return Array.from(
    { length: LAP_COUNT },
    (_, lap) => index + lap * count,
  ).reduce((closest, candidate) =>
    Math.abs(candidate - reference) < Math.abs(closest - reference)
      ? candidate
      : closest,
  );
}

function middleLapSlide(index: number, count: number): number {
  return count > 1 ? MIDDLE_LAP * count + index : index;
}

function middleLapShift(physicalIndex: number, count: number): number {
  return count > 1
    ? (MIDDLE_LAP - Math.floor(physicalIndex / count)) * count
    : 0;
}

export function GameSelectionCarousel({
  games,
  selectedIndex,
  continuation,
  continuationId,
  colorsInGame,
  isCovered,
  onSelect,
}: GameSelectionCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const mouseGesture = useRef<MouseGesture | null>(null);
  const suppressClick = useRef(false);
  const initializedOrder = useRef("");
  const focusedSlide = useRef(middleLapSlide(selectedIndex, games.length));
  const selectedGameIndex = useRef(selectedIndex);
  const isNavigating = useRef(false);
  const isTouching = useRef(false);
  const touchStartedAt = useRef(0);
  const settleTimer = useRef<number | undefined>(undefined);
  const lastMoveSoundAt = useRef(-Infinity);
  const [activeSlide, setActiveSlide] = useState(
    middleLapSlide(selectedIndex, games.length),
  );
  const [restingSlide, setRestingSlide] = useState(activeSlide);
  const [mouseDragging, setMouseDragging] = useState(false);
  const count = games.length;
  const orderKey = games.map(({ to }) => to).join("|");
  const sheetPreviews = useMemo(
    () => games.map(({ sheetPreview }) => sheetPreview),
    [games],
  );
  const sheetPictures = useFramedSheetPictures(
    scrollerRef,
    sheetPreviews,
    selectedIndex,
  );

  const scrollToSlide = useCallback(
    (index: number, behavior: ScrollBehavior) => {
      const scroller = scrollerRef.current;
      const slide = scroller?.children[index] as HTMLElement | undefined;
      if (!scroller || !slide) return;
      const left =
        slide.offsetLeft + slide.offsetWidth / 2 - scroller.clientWidth / 2;
      scroller.scrollTo({
        left,
        behavior: prefersReducedMotion() ? "instant" : behavior,
      });
      if (behavior === "instant") updateVisualProximity(scroller);
    },
    [],
  );

  const slideTo = useCallback(
    function slideTo(physicalIndex: number) {
      isNavigating.current = true;
      scrollToSlide(physicalIndex, "smooth");
    },
    [scrollToSlide],
  );

  const focusSlide = useCallback(
    function focusSlide(index: number, audible = false) {
      const previous = focusedSlide.current;
      if (previous === index) return;
      focusedSlide.current = index;
      setActiveSlide(index);
      if (audible && previous % count !== index % count) {
        const now = performance.now();
        if (now - lastMoveSoundAt.current >= 175) {
          playCarouselMoveSound();
          lastMoveSoundAt.current = now;
        }
      }
    },
    [count],
  );

  function recenterScroll(scroller: HTMLDivElement): number {
    const physicalIndex = centeredSlide(scroller);
    if (count < 2) return physicalIndex;
    const lapShift = middleLapShift(physicalIndex, count);
    if (!lapShift) return physicalIndex;
    const from = scroller.children[physicalIndex] as HTMLElement;
    const to = scroller.children[physicalIndex + lapShift] as HTMLElement;
    const offset = to.offsetLeft - from.offsetLeft;
    scroller.scrollLeft += offset;
    if (mouseGesture.current?.dragged) {
      mouseGesture.current.startScroll += offset;
    }
    return physicalIndex + lapShift;
  }

  function commitSlide(scroller: HTMLDivElement) {
    if (mouseGesture.current?.dragged) return;
    const physicalIndex = recenterScroll(scroller);
    focusSlide(physicalIndex);
    setRestingSlide(physicalIndex);
    isNavigating.current = false;
    const logicalIndex = physicalIndex % count;
    if (selectedGameIndex.current !== logicalIndex) {
      selectedGameIndex.current = logicalIndex;
      onSelect(logicalIndex);
    }
  }

  useLayoutEffect(() => {
    selectedGameIndex.current = selectedIndex;
    if (!count) return;
    const orderChanged = initializedOrder.current !== orderKey;
    initializedOrder.current = orderKey;
    if (orderChanged) {
      const initial = middleLapSlide(selectedIndex, count);
      focusedSlide.current = initial;
      setActiveSlide(initial);
      setRestingSlide(initial);
      if (scrollerRef.current) clearVisualProximity(scrollerRef.current);
      scrollToSlide(initial, "instant");
      return;
    }
    if (focusedSlide.current % count !== selectedIndex) {
      const nearest = closestCopy(selectedIndex, focusedSlide.current, count);
      focusSlide(nearest);
      scrollToSlide(nearest, "smooth");
    }
  }, [selectedIndex, count, orderKey, scrollToSlide, focusSlide]);

  function settleAfterScroll(scroller: HTMLDivElement) {
    window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(() => {
      if (!isTouching.current) commitSlide(scroller);
    }, SCROLL_SETTLE_MS);
  }

  useEffect(() => () => window.clearTimeout(settleTimer.current), []);

  function handleTouchRelease(event: TouchEvent<HTMLDivElement>) {
    if (event.touches.length > 0) return;
    isTouching.current = false;
    settleAfterScroll(event.currentTarget);
  }

  useEffect(() => {
    function handleResize() {
      const index = closestCopy(
        selectedGameIndex.current,
        focusedSlide.current,
        count,
      );
      scrollToSlide(index, "instant");
      focusedSlide.current = index;
      setActiveSlide(index);
      setRestingSlide(index);
    }
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [count, scrollToSlide]);

  function handleMouseDown(event: PointerEvent<HTMLDivElement>) {
    mouseGesture.current = null;
    suppressClick.current = false;
    isNavigating.current = true;
    if (event.pointerType !== "mouse") return;
    const physicalIndex = recenterScroll(event.currentTarget);
    focusSlide(physicalIndex);
    updateVisualProximity(event.currentTarget);
    if (event.button !== 0) return;
    mouseGesture.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startScroll: event.currentTarget.scrollLeft,
      dragged: false,
    };
  }

  function handleMouseMove(event: PointerEvent<HTMLDivElement>) {
    const gesture = mouseGesture.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const distance = event.clientX - gesture.startX;
    if (!gesture.dragged && Math.abs(distance) < MOUSE_DRAG_SLOP_PX) return;
    if (!gesture.dragged) {
      gesture.dragged = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setMouseDragging(true);
    }
    event.currentTarget.scrollLeft = gesture.startScroll - distance;
  }

  function handleMouseUp(event: PointerEvent<HTMLDivElement>) {
    const gesture = mouseGesture.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    mouseGesture.current = null;
    if (!gesture.dragged) {
      suppressClick.current =
        Math.abs(event.clientY - gesture.startY) >= MOUSE_DRAG_SLOP_PX;
      return;
    }
    suppressClick.current = true;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const nearest = centeredSlide(event.currentTarget);
    const step = slideStep(event.currentTarget);
    const distance = event.clientX - gesture.startX;
    const direction = Math.sign(-distance);
    const start = centeredSlide(event.currentTarget, gesture.startScroll);
    const target =
      nearest === start && Math.abs(distance) > step * 0.18
        ? Math.max(
            0,
            Math.min(
              event.currentTarget.children.length - 1,
              start + direction,
            ),
          )
        : nearest;
    setMouseDragging(false);
    scrollToSlide(target, "smooth");
  }

  const openSlide = useCallback(function openSlide() {
    flushSync(() => setRestingSlide(focusedSlide.current));
  }, []);

  if (!count) return null;
  const lapCount = count > 1 ? LAP_COUNT : 1;

  return (
    <div className="game-selection__carousel-region">
      <div
        className="game-selection__carousel"
        role="group"
        aria-roledescription="カルーセル"
        aria-label="左右にスライドしてパズルを切り替え"
        tabIndex={0}
        ref={scrollerRef}
        data-mouse-dragging={mouseDragging}
        onScroll={(event) => {
          const physicalIndex = centeredSlide(event.currentTarget);
          updateVisualProximity(event.currentTarget);
          focusSlide(physicalIndex, isNavigating.current);
          settleAfterScroll(event.currentTarget);
        }}
        onScrollEnd={(event) => {
          if (isTouching.current) {
            const interruptedByTouch =
              performance.now() - touchStartedAt.current < TOUCH_INTERRUPT_MS;
            if (interruptedByTouch) return;
            isTouching.current = false;
          }
          commitSlide(event.currentTarget);
        }}
        onTouchStart={() => {
          isTouching.current = true;
          touchStartedAt.current = performance.now();
          window.clearTimeout(settleTimer.current);
        }}
        onTouchEnd={handleTouchRelease}
        onTouchCancel={handleTouchRelease}
        onWheel={(event) => {
          isNavigating.current = true;
          const physicalIndex = recenterScroll(event.currentTarget);
          focusSlide(physicalIndex);
          updateVisualProximity(event.currentTarget);
        }}
        onPointerDown={handleMouseDown}
        onPointerMove={handleMouseMove}
        onPointerUp={handleMouseUp}
        onPointerCancel={() => {
          mouseGesture.current = null;
          setMouseDragging(false);
        }}
        onDragStart={(event) => event.preventDefault()}
        onClickCapture={(event) => {
          if (!suppressClick.current || event.detail === 0) return;
          suppressClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
        onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
            return;
          event.preventDefault();
          isNavigating.current = true;
          const next =
            event.key === "Home"
              ? closestCopy(0, focusedSlide.current, count)
              : event.key === "End"
                ? closestCopy(count - 1, focusedSlide.current, count)
                : Math.max(
                    0,
                    Math.min(
                      count * lapCount - 1,
                      focusedSlide.current +
                        (event.key === "ArrowRight" ? 1 : -1),
                    ),
                  );
          focusSlide(next, true);
          scrollToSlide(next, "smooth");
        }}
      >
        {Array.from({ length: lapCount }, (_, lap) => lap).flatMap((lap) =>
          games.map((game, index) => {
            const physicalIndex = lap * count + index;
            const active = activeSlide === physicalIndex;
            const selected =
              active ||
              physicalIndex ===
                activeSlide + middleLapShift(activeSlide, count);
            const showsContinuation = selected && selectedIndex === index;
            return (
              <GameSelectionSlide
                key={`${lap}-${game.to}`}
                name={game.name}
                pictogramSvg={game.pictogramSvg}
                pictogramShowcaseSvg={game.pictogramShowcaseSvg}
                to={game.to}
                physicalIndex={physicalIndex}
                position={index + 1}
                count={count}
                active={active}
                selected={selected}
                resting={restingSlide === physicalIndex}
                isCovered={isCovered}
                colorsIn={colorsInGame === game.to && selectedIndex === index}
                continuation={showsContinuation ? continuation : null}
                continuationId={continuationId}
                sheetPreview={game.sheetPreview}
                sheetPictures={
                  game.sheetPreview &&
                  sheetPictures.get(game.sheetPreview.gameId)
                }
                onChoose={slideTo}
                onOpen={openSlide}
              />
            );
          }),
        )}
      </div>
    </div>
  );
}
