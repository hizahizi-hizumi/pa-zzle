---
paths:
  - "frontend/src/**/*.{ts,tsx,css}"
  - "frontend/styles/globals.css"
---

# 動き

- 共通UIの時間とイージングは `@theme` の動きのトークンから取る。
  - Tailwind では `duration-(--duration-*)` と `ease-*`、CSS では `var(--duration-*)` と `var(--ease-*)`、TS（Web Animations API）では `@/lib/motion` の `MOTION_DURATION_MS` と `MOTION_EASING` を使う。
- ゲームの演出・結果画面の演出・図鑑の変化の演出・画面の行き来とその前後の演出の時間・イージングは、トークンかその演出の名前付き定数にする。
  - トークンに合わせるために演出の値を変えない。
- 画面の行き来の動きの種類は `@/app/navigation/screen-transition-kind` の `screenTransitionKind` で、行き来する画面の組から決める。
- 画面の行き来はルーターの `navigate` で起こす。
- 画面の行き来の動きは `@/app/shell/screen-transitions` の `installScreenTransitions` で付ける。
- 画面の行き来で画面とは別に運ぶものの動きは、`installScreenTransitions` に、行き来の種類ごとの `@/lib/screen-transition` の `ScreenTransitionCarrier` で渡す。
  - 行き来した先の画面で、運ぶものに付ける動きは、`after` に渡る `screensSwapped` を待ってから始める。
- 行き来した先の画面が開いたときに始める演出は、`@/lib/screen-transition` の `afterScreenTransition` で始める。
- 動きを減らす設定は `@/lib/motion` の `prefersReducedMotion` で判定し、TS から動かす演出はその設定で動かさない。
- 描いている間に設定が変わったら見た目を切り替える画面は、`subscribePrefersReducedMotion` で設定の変化に追従する。
- 操作が通らなかったことを返す動きは `@/lib/motion` の `playRefusalNudge` で再生する。
- 盤の上の物を持ち上げる・移す時間と、完成の演出の時間は `@/games/play-motion` から取る。
  - 氷の上を滑る・液を注ぐのような、そのゲームだけの動きは除く。
- 完成の演出は `@/components/BoardClearAnimation` で付ける。
  - 盤の外の物も一緒に変えるときと、最後の1手の動きに時刻を合わせるときは、`@/games/play-motion` の `animateClearChange` を直接使う。
  - 盤の全体を一度に替えられない完成は、`@/games/play-motion` の時刻に合わせてゲームで作る。

## 適用除外

- `frontend/src/components/ui/**` には当てない。
