import {
  isFiniteNumber,
  isNonNegativeFiniteNumber,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";

export type PlayScreen = "playing" | "how-to-play";

type PlayPlace = PlayScreen | "away";

type NotThinkingTimes = {
  awayMs: number;
  howToPlayMs: number;
};

/** いつも1か所にだけ居るものとして数え、離れていた時間と遊び方の時間を重ねない。 */
export type PlayPresence = NotThinkingTimes & {
  startedAt: number;
  current: { place: PlayPlace; since: number };
};

export function startPlayPresence(
  startedAt: number,
  place: PlayPlace,
): PlayPresence {
  return {
    startedAt,
    awayMs: 0,
    howToPlayMs: 0,
    current: { place, since: startedAt },
  };
}

function countUntil(presence: PlayPresence, at: number): NotThinkingTimes {
  const { awayMs, howToPlayMs, current } = presence;
  // 解き終えた後の後始末で離れると、居始めた時刻のほうが、解き終えた時刻より後になる。
  const stayedMs = Math.max(0, at - current.since);
  return {
    awayMs: awayMs + (current.place === "away" ? stayedMs : 0),
    howToPlayMs: howToPlayMs + (current.place === "how-to-play" ? stayedMs : 0),
  };
}

export function movePlayPresence(
  presence: PlayPresence,
  place: PlayPlace,
  at: number,
): PlayPresence | null {
  const { current } = presence;
  if (current.place === place) {
    return presence;
  }
  // 端末の時計が戻っていて、居た時間が分からない。
  if (current.place !== "playing" && at < current.since) {
    return null;
  }
  return {
    ...presence,
    ...countUntil(presence, at),
    current: { place, since: at },
  };
}

export function resumePlayPresence(
  presence: PlayPresence,
  place: PlayPlace,
  at: number,
): PlayPresence | null {
  // 画面を閉じるときは必ず離れた状態で残る。そうでなければ、アプリが落ちたかタブが複製されていて、
  // いつまで遊んでいたかが分からない。
  return presence.current.place === "away"
    ? movePlayPresence(presence, place, at)
    : null;
}

export function measureNotThinkingTimes(
  presence: PlayPresence,
  endedAt: number,
): NotThinkingTimes | null {
  const times = countUntil(presence, endedAt);
  // 端末の時計が戻ると、数えた時間が開始から終わりまでの時間より長くなり、どちらが正しいか分からない。
  return times.awayMs + times.howToPlayMs > endedAt - presence.startedAt
    ? null
    : times;
}

function isCurrentPlace(value: unknown): value is PlayPresence["current"] {
  return (
    isRecordObject(value) &&
    (value.place === "playing" ||
      value.place === "how-to-play" ||
      value.place === "away") &&
    isFiniteNumber(value.since)
  );
}

export function isPlayPresence(value: unknown): value is PlayPresence {
  return (
    isRecordObject(value) &&
    isFiniteNumber(value.startedAt) &&
    isNonNegativeFiniteNumber(value.awayMs) &&
    isNonNegativeFiniteNumber(value.howToPlayMs) &&
    isCurrentPlace(value.current)
  );
}
