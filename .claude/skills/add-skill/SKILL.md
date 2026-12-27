---
name: add-skill
description: >
  会話の流れから .claude/skills/ にスキルを作る（同じ作業を扱うスキルがあればそれを直す）。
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
6. 次をユーザーに伝える
   - 書いたファイルのパス
   - `/<スキル名>` で起動して確かめられること
   - `slim-skill` が返した報告
