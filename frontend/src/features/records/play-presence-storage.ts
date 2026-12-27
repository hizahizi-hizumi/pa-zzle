import type { PlayStartKey } from "@pa-zzle/shared/records/play-attempt";
import { hasStartedPlay } from "@/features/records/play-attempt-storage";
import {
  isPlayPresence,
  movePlayPresence,
  type PlayPresence,
  type PlayScreen,
  resumePlayPresence,
  startPlayPresence,
} from "@/features/records/play-presence";
import { parseStoredJson } from "@/lib/browser-storage";
import {
  isDocumentVisible,
  subscribeDocumentVisibility,
} from "@/lib/document-visibility";

// 途中の盤面と同じく、タブごとに、ゲームごとの最後のプレイだけを持つ。
const PLAY_PRESENCE_KEY_PREFIX = "pa-zzle.play-presence.v1.";

function readLatestPlayPresence(gameId: string): PlayPresence | null {
  try {
    const stored = window.sessionStorage.getItem(
      `${PLAY_PRESENCE_KEY_PREFIX}${gameId}`,
    );
    const presence = stored === null ? null : parseStoredJson(stored);
    return isPlayPresence(presence) ? presence : null;
  } catch {
    return null;
  }
}

export function readPlayPresence(play: PlayStartKey): PlayPresence | null {
  const presence = readLatestPlayPresence(play.gameId);
  return presence?.startedAt === play.startedAt ? presence : null;
}

function savePlayPresence(gameId: string, presence: PlayPresence | null): void {
  const key = `${PLAY_PRESENCE_KEY_PREFIX}${gameId}`;
  try {
    // 書けなかったときに古い値を残すと、数え漏れた時間が測れたものとして残る。
    window.sessionStorage.removeItem(key);
    if (presence) {
      window.sessionStorage.setItem(key, JSON.stringify(presence));
    }
  } catch {}
}

function updatePlayPresence(
  play: PlayStartKey,
  update: (presence: PlayPresence) => PlayPresence | null,
): void {
  // bfcache から戻った画面が、その後に始めた別のプレイの値を変えないよう、開始時刻まで合うものだけを変える。
  const presence = readPlayPresence(play);
  if (!presence) {
    return;
  }
  const updated = update(presence);
  if (updated !== presence) {
    savePlayPresence(play.gameId, updated);
  }
}

function stayOnScreen(play: PlayStartKey, screen: PlayScreen): () => void {
  function follow() {
    updatePlayPresence(play, (presence) =>
      movePlayPresence(
        presence,
        isDocumentVisible() ? screen : "away",
        Date.now(),
      ),
    );
  }
  function leave() {
    updatePlayPresence(play, (presence) =>
      movePlayPresence(presence, "away", Date.now()),
    );
  }

  const unsubscribeVisibility = subscribeDocumentVisibility(follow);
  window.addEventListener("pagehide", leave);
  window.addEventListener("pageshow", follow);
  return () => {
    unsubscribeVisibility();
    window.removeEventListener("pagehide", leave);
    window.removeEventListener("pageshow", follow);
    leave();
  };
}

/** 戻り値を呼ぶまでプレイ画面に居るものとして数える。その試行を保存する前に呼ぶ。 */
export function enterPlay(play: PlayStartKey): () => void {
  const place = isDocumentVisible() ? "playing" : "away";
  if (readPlayPresence(play)) {
    updatePlayPresence(play, (presence) =>
      resumePlayPresence(presence, place, Date.now()),
    );
  } else {
    // 始めたことがあるのに数えた値が無いプレイは、途中までの時間が分からないので数え始めない。
    savePlayPresence(
      play.gameId,
      hasStartedPlay(play) ? null : startPlayPresence(play.startedAt, place),
    );
  }
  return stayOnScreen(play, "playing");
}

/** 戻り値を呼ぶまで、このタブで最後に始めたプレイの途中に遊び方を開いているものとして数える。 */
export function enterHowToPlay(gameId: string): (() => void) | undefined {
  const latest = readLatestPlayPresence(gameId);
  if (!latest) {
    return undefined;
  }
  const play = { gameId, startedAt: latest.startedAt };
  updatePlayPresence(play, (presence) =>
    resumePlayPresence(
      presence,
      isDocumentVisible() ? "how-to-play" : "away",
      Date.now(),
    ),
  );
  return stayOnScreen(play, "how-to-play");
}
