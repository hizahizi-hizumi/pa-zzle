import type {
  Make24Operation,
  Make24Selection,
} from "@/games/make-24/play/press";
import type {
  Make24ProblemIdentity,
  Make24SolveWorkload,
} from "@/games/make-24/problem/problem";
import type { Make24Card, Make24Cards } from "@/games/make-24/puzzle/cards";
import { isMake24Expression } from "@/games/make-24/puzzle/expression";
import type { Make24Session } from "@/games/make-24/session/session";
import type { GameProgress } from "@/games/play";
import type { PlayStateCodec } from "@/games/play-state-persistence";
import { isRecordObject } from "@/lib/type-guards";

export type Make24PlayState = {
  problemIdentity: Make24ProblemIdentity;
  workload: Make24SolveWorkload;
  session: Make24Session;
  progress: GameProgress;
  selection: Make24Selection | null;
  operation: Make24Operation | null;
};

function isMake24CardOrVacancy(value: unknown): value is Make24Card | null {
  return (
    value === null ||
    (isRecordObject(value) &&
      isRecordObject(value.value) &&
      Number.isInteger(value.value.numerator) &&
      Number.isInteger(value.value.denominator) &&
      isMake24Expression(value.expression))
  );
}

function parseCards(value: unknown): Make24Cards {
  const cards: unknown = typeof value === "string" ? JSON.parse(value) : null;
  if (!Array.isArray(cards) || !cards.every(isMake24CardOrVacancy)) {
    throw new Error("メイク24の札として読めない保存です");
  }
  return cards;
}

/** 始めの4枚には、空いた場所も合わせた札も無く、読み戻すときの見本にならないので、札の並びは文字列で保存して自分で確かめる。 */
export function serializeMake24Session(session: Make24Session) {
  return {
    ...session,
    puzzleState: JSON.stringify(session.puzzleState),
    history: session.history.map((cards) => JSON.stringify(cards)),
  };
}

export function deserializeMake24Session(value: unknown): Make24Session | null {
  if (!isRecordObject(value) || !Array.isArray(value.history)) {
    return null;
  }
  return {
    ...value,
    puzzleState: parseCards(value.puzzleState),
    history: value.history.map(parseCards),
  } as unknown as Make24Session;
}

export const make24PlayStateCodec: PlayStateCodec<Make24PlayState> = {
  serialize: (state) => ({
    ...state,
    session: serializeMake24Session(state.session),
  }),
  deserialize(value) {
    if (!isRecordObject(value)) {
      return null;
    }
    const session = deserializeMake24Session(value.session);
    return session && ({ ...value, session } as Make24PlayState);
  },
};
