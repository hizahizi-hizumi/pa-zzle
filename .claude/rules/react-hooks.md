---
paths:
  - "frontend/src/**/*.{ts,tsx}"
---

# React Hooks

## 適用除外

- `frontend/src/components/ui/**` には当てない。

## state

- stateは、その値を表示する場所ではなく、その意味を所有する責務で管理する。
- propsや既存stateからレンダー中に求められる値を、別のstateとして保持しない。
- propsをstateへ複製して `useEffect` で同期し続ける設計にしない。
  - 初期値として使う場合は、その契約を明確にする。
- テストで初めの状態を作るために受け取る props・引数は任意で受け取り、渡さないときは本番と同じ状態から始める。

## effect

- `useEffect` は、ブラウザAPI・タイマー・購読・ストレージなど、React外部のシステムとの同期にだけ使う。
- ユーザー操作に起因する処理は、state変化を `useEffect` で監視せずイベントハンドラで実行する。
