import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import {
  FLAP_MARKED_TURN_MS,
  FLAP_TYPED_TURN_MS,
} from "@/games/kotoba-ate/ui/board/board-timing";
import {
  FlapFace,
  type FlapFaceTone,
} from "@/games/kotoba-ate/ui/board/KotobaAteBoard/KotobaAteWordRow/KotobaAteFlap/FlapFace";
import { turnFlap } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/KotobaAteWordRow/KotobaAteFlap/turn-flap";
import { cn } from "@/lib/utils";

type KotobaAteFlapProps = {
  world?: string;
  row?: number;
  col?: number;
  kana: string;
  mark?: KotobaAteMark;
  pendingRomaji?: string;
  tone?: FlapFaceTone;
  revealStartMs?: number;
  label: string;
  overlay?: ReactNode;
};

type ShownFace = { kana: string; mark?: KotobaAteMark; tone: FlapFaceTone };

type FlapTurn = { id: number; from: ShownFace };

const halfClassNames = {
  upper: "absolute inset-0 [clip-path:inset(0_0_50%_0)]",
  lower: "absolute inset-0 [clip-path:inset(50%_0_0_0)]",
} as const;

export function KotobaAteFlap({
  kana,
  mark,
  pendingRomaji = "",
  tone = "waiting",
  revealStartMs = 0,
  label,
  overlay,
}: KotobaAteFlapProps) {
  const [shown, setShown] = useState<ShownFace>({ kana, mark, tone });
  const [turn, setTurn] = useState<FlapTurn | null>(null);
  const fallingUpperRef = useRef<HTMLSpanElement>(null);
  const fallingLowerRef = useRef<HTMLSpanElement>(null);
  const waitingLowerRef = useRef<HTMLSpanElement>(null);

  if (shown.kana !== kana || shown.mark !== mark) {
    setShown({ kana, mark, tone });
    // 色が付く板は、最後の文字を入れるのと同時に決定しても、入れた文字の面からめくる。
    const marksWord = shown.mark === undefined && mark !== undefined;
    setTurn({
      id: (turn?.id ?? 0) + 1,
      from: marksWord ? { kana, tone: "input" } : shown,
    });
  } else if (shown.tone !== tone) {
    setShown({ kana, mark, tone });
  }

  const revealing =
    turn !== null && turn.from.mark === undefined && mark !== undefined;
  const turnId = turn?.id ?? null;

  useLayoutEffect(() => {
    if (turnId === null) {
      return;
    }
    return turnFlap(
      {
        fallingUpper: fallingUpperRef.current,
        fallingLower: fallingLowerRef.current,
        waitingLower: waitingLowerRef.current,
      },
      revealing
        ? { delayMs: revealStartMs, durationMs: FLAP_MARKED_TURN_MS }
        : { delayMs: 0, durationMs: FLAP_TYPED_TURN_MS },
      () => setTurn((current) => (current?.id === turnId ? null : current)),
    );
  }, [turnId, revealing, revealStartMs]);

  return (
    <span
      role="img"
      aria-label={label}
      className="relative block rounded-[3px] h-(--flap-height) w-(--flap-width) font-bold font-sans text-[length:calc(var(--flap-height)*0.74)] leading-none [perspective:calc(var(--flap-height)*3.7)]"
    >
      <FlapFace
        kana={kana === "" ? pendingRomaji : kana}
        mark={mark}
        tone={tone}
        tentative={kana === ""}
      />
      {turn === null ? null : (
        <span aria-hidden="true" key={turn.id} className="contents">
          <span ref={waitingLowerRef} className={halfClassNames.lower}>
            <FlapFace {...turn.from} />
          </span>
          <span
            ref={fallingLowerRef}
            className={cn(halfClassNames.lower, "opacity-0")}
          >
            <FlapFace kana={kana} mark={mark} tone={tone} />
          </span>
          <span ref={fallingUpperRef} className={halfClassNames.upper}>
            <FlapFace {...turn.from} />
          </span>
        </span>
      )}
      {overlay}
    </span>
  );
}
