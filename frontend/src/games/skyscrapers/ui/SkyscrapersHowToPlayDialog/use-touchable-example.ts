import { useRef, useState } from "react";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import type { SkyscrapersOperation } from "@/games/skyscrapers/play/use-skyscrapers-play";
import {
  createSkyscrapersExampleSession,
  SKYSCRAPERS_EXAMPLE_SIZE,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/example-city";
import {
  findSelectedExampleCity,
  isExampleGroupChanged,
  pressSkyscrapersExample,
  type SkyscrapersExampleGroup,
  type SkyscrapersExamplePress,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/example-group";
import {
  findSkyscrapersExampleHint,
  followSkyscrapersExampleHint,
  type SkyscrapersExampleHintProgress,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/example-hint";
import type { SkyscrapersHowToPlayExample } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/figure-boards";
import { useSkyscrapersSoundEffects } from "@/games/skyscrapers/ui/use-skyscrapers-sound-effects";

type SkyscrapersTouchableExample = {
  group: SkyscrapersExampleGroup;
  hint: SkyscrapersExamplePress | null;
  operation: { city: number; operation: SkyscrapersOperation } | null;
  press: (pressed: SkyscrapersExamplePress) => void;
};

export function useTouchableExample({
  cities,
  hints,
}: SkyscrapersHowToPlayExample): SkyscrapersTouchableExample {
  const [initial] = useState<SkyscrapersExampleGroup>(() => ({
    sessions: cities.map(createSkyscrapersExampleSession),
    inputMode: "building",
  }));
  const [group, setGroup] = useState(initial);
  const [progress, setProgress] = useState<SkyscrapersExampleHintProgress>({
    step: 0,
    cities: initial,
  });
  const [operation, setOperation] =
    useState<SkyscrapersTouchableExample["operation"]>(null);
  const nextOperationIdRef = useRef(1);
  const reportChange = useReportHowToPlayExampleChange();

  // 例は解き終える問題ではないので、クリアの音の段へは進めない。
  useSkyscrapersSoundEffects(
    operation?.operation ?? null,
    "playing",
    SKYSCRAPERS_EXAMPLE_SIZE,
  );

  function press(pressed: SkyscrapersExamplePress): void {
    const { group: next, operation: pressedOperation } =
      pressSkyscrapersExample(group, pressed, nextOperationIdRef.current++);
    const city = findSelectedExampleCity(group);
    setGroup(next);
    setProgress(
      followSkyscrapersExampleHint(
        hints,
        progress,
        pressed,
        group,
        next,
        initial,
      ),
    );
    setOperation(
      pressedOperation === null || city === null
        ? null
        : { city, operation: pressedOperation },
    );
    reportChange(isExampleGroupChanged(next, initial));
  }

  return {
    group,
    hint: findSkyscrapersExampleHint(hints, progress, group),
    operation,
    press,
  };
}
