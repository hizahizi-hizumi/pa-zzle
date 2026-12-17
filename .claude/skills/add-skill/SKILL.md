---
name: add-skill
description: >
  会話の流れから .claude/skills/ にスキルを作り（同じ作業を扱うスキルがあればそれを直し）、slim-skill で軽くし、skill-reviewer と context-reviewer の指摘を直してから報告する。
  スキルを作るか直すよう頼まれたとき（「スキルを追加して」「add a skill」）に使う。
  手順や結果を変えずにスキルを軽くするだけのときは `slim-skill` を使う。
---

# add-skill

1. `.claude/rules/skills.md` を読む
2. `.claude/rules/context-engineering.md` を読み、手順の置き場所がスキルで合っているかを確かめる
   - 合っていなければ、置くべき場所と理由をユーザーに伝え、スキルとして作るかをユーザーに決めてもらう
     - 作らないときは終える
3. `.claude/skills/*/SKILL.md` を Glob して既存のスキルを読み、同じ作業を扱うスキルを探す
4. 3 で見つかったスキルがあるときはそのスキルを直し、無いときは新しく作る
   - 会話からスキル名・フロントマター（`description`・`allowed-tools`・`disable-model-invocation` など）・手順・補助ファイルを決め、skills.md に沿って `.claude/skills/<スキル名>/` に書く
5. `slim-skill` スキルを起動して書いた SKILL.md のパスを渡し、簡素化の報告を受け取る
6. `skill-reviewer` と `context-reviewer` のエージェントを並行して起動して書いた SKILL.md と変更した共有ファイルのパスを渡し、返った指摘を直す
   - 指摘が誤っていて直さないときは理由を控える
   - 指摘を直したときは、指摘を返したエージェントをもう一度起動する
     - 回数と最後の回の指摘の扱いは `AGENTS.md` の「進め方」の見直しに従う
7. 次をユーザーに伝える
   - 書いたファイルのパス
   - `/<スキル名>` で起動して確かめられること
   - `slim-skill` が返した報告
   - 直さなかった指摘とその理由、最後の起動で直さずに人間に任せた指摘
   - レビュアーが各回に返した「ほかの気づき」（重なりはまとめる）
