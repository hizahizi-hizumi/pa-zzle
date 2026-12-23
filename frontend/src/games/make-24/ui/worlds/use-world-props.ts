import { useState, useSyncExternalStore } from "react";

import type {
  Make24Operation,
  Make24Selection,
} from "@/games/make-24/play/press";
import type { Make24Card, Make24Cards } from "@/games/make-24/puzzle/cards";
import {
  formatMake24Expression,
  listMake24ExpressionNumbers,
} from "@/games/make-24/puzzle/expression";
import type { Make24Operator } from "@/games/make-24/puzzle/operator";
import {
  isLastMake24CardLeft,
  isMake24Solved,
} from "@/games/make-24/puzzle/rules";
import type {
  Make24WorldCard,
  Make24WorldEvent,
  Make24WorldProps,
} from "@/games/make-24/ui/worlds/world-contract";
import type { GameProgress } from "@/games/play";
import {
  prefersReducedMotion,
  subscribePrefersReducedMotion,
} from "@/lib/motion";

type WorldInput = {
  cards: Make24Cards;
  selection: Make24Selection | null;
  operation: Make24Operation | null;
  progress: GameProgress;
  onPressCard: (cardIndex: number) => void;
  onPressOperator: (operator: Make24Operator) => void;
  onClearComplete: () => void;
};

type EventBody = Make24WorldEvent extends infer Event
  ? Event extends { id: number }
    ? Omit<Event, "id">
    : never
  : never;

function toWorldCard({ value, expression }: Make24Card): Make24WorldCard {
  return {
    value,
    expression,
    expressionText:
      expression.kind === "number" ? null : formatMake24Expression(expression),
    numbers: listMake24ExpressionNumbers(expression),
  };
}

function describeOperation(
  cards: Make24Cards,
  operation: Make24Operation,
): EventBody | null {
  switch (operation.type) {
    case "combined": {
      const { firstIndex, secondIndex, firstCard, secondCard } = operation;
      const result = cards[secondIndex];
      return result?.expression.kind === "operation"
        ? {
            type: "merged",
            firstIndex,
            secondIndex,
            operator: result.expression.operator,
            first: toWorldCard(firstCard),
            second: toWorldCard(secondCard),
            result: toWorldCard(result),
          }
        : null;
    }
    case "division-by-zero":
      return {
        type: "divided-by-zero",
        firstIndex: operation.firstIndex,
        secondIndex: operation.secondIndex,
      };
    case "card-missing":
    case "last-card":
      return { type: "refused", reason: operation.type };
  }
}

function describeRewind(before: Make24Cards, after: Make24Cards): EventBody {
  const returned = after.flatMap((card, index) =>
    card && !before[index] ? [index] : [],
  );
  const [firstIndex = -1] = returned;
  const first = after[firstIndex];
  // 盤面を戻すと札は作り直されるので、同じ札かは式で比べる。
  const secondIndex = after.findIndex((card, index) => {
    const combined = before[index]?.expression;
    return (
      first &&
      card &&
      combined?.kind === "operation" &&
      formatMake24Expression(combined.left) ===
        formatMake24Expression(first.expression) &&
      formatMake24Expression(combined.right) ===
        formatMake24Expression(card.expression)
    );
  });
  const second = after[secondIndex];
  const undone = before[secondIndex];
  return returned.length === 1 && first && second && undone
    ? {
        type: "undone",
        firstIndex,
        secondIndex,
        undone: toWorldCard(undone),
        first: toWorldCard(first),
        second: toWorldCard(second),
      }
    : { type: "restarted" };
}

export function useWorldProps({
  cards,
  selection,
  operation,
  progress,
  onPressCard,
  onPressOperator,
  onClearComplete,
}: WorldInput): Make24WorldProps {
  const reducedMotion = useSyncExternalStore(
    subscribePrefersReducedMotion,
    prefersReducedMotion,
  );
  const [tracked, setTracked] = useState<{
    cards: Make24Cards;
    operation: Make24Operation | null;
    event: Make24WorldEvent | null;
  }>({ cards, operation, event: null });
  let { event } = tracked;
  if (tracked.cards !== cards || tracked.operation !== operation) {
    const body =
      operation && operation !== tracked.operation
        ? describeOperation(cards, operation)
        : tracked.cards === cards
          ? null
          : describeRewind(tracked.cards, cards);
    if (body) {
      event = { ...body, id: (event?.id ?? 0) + 1 };
    }
    setTracked({ cards, operation, event });
  }

  const solved = isMake24Solved(cards);
  const lastIndex = isLastMake24CardLeft(cards)
    ? cards.findIndex((card) => card !== null)
    : -1;
  const lastCard = cards[lastIndex];
  return {
    cards: cards.map((card) => card && toWorldCard(card)),
    selection,
    enabled: progress === "playing",
    event,
    stuck: lastIndex >= 0 && !solved,
    clearing: progress === "clearing",
    finished:
      solved && lastCard
        ? { card: toWorldCard(lastCard), cardIndex: lastIndex }
        : null,
    reducedMotion,
    onPressCard,
    onPressOperator,
    onClearComplete,
  };
}
