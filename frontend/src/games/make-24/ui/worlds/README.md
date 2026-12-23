# 世界の試作

メイク24のプレイ画面の見た目を差し替えて見比べるための、捨てるコード。
ルール・押し方・選び・記録・音・見出し・待ったは本番のまま動く。世界が書くのは、目標・札・記号・地の絵と、その動きだけ。

消すときは、このディレクトリと、`PlayableMake24.tsx` の `Make24WorldPlay`（`Make24Play` に戻す）を消す。

## 書く場所

- 触るのは `world-<記号>/` の中だけ。ファイルは自由に足してよい。ほかの世界と、この階層のファイルは変えない。
- `world-<記号>/index.tsx` から `world: Make24World` を export する。最初は `sample/` の仮の姿が入っている。`sample/` は変えずに、写して使う。
- 契約は `world-contract.ts`。`ground`（地の色と明暗）・`Backdrop`（画面全体の地の絵。省ける）・`Board`（目標・札・記号）の3つを渡す。

## 使う部品

| 名前 | すること |
|---|---|
| `WorldCardButton`・`WorldOperatorButton` | 押し方・読み上げ名・キー操作・`data-key-target` の付いたボタン。札と記号は必ずこれで描く。位置・大きさ・中身は自由。札の無い場所では何も描かない |
| `WorldNumber` | 整数・分数・マイナスの数。字の大きさと色は親から受け継ぎ、けた数が多いと縮む |
| `useWorldEventEffect(event, run)` | 合わせた・待った・戻した・弾かれた、の直後に1回だけ動きを流す |
| `useFinishWorldClear(props, 長さ)` | クリア演出の長さだけ待って結果へ進める。既定は 2.2秒、動きを減らす設定では 1.4秒。自分で終わりを決めるなら `onClearComplete` を1回呼ぶ |

## 場面

- 始め: `cards` は4枚。`selection` が `null` の間、記号は押しても選べない。
- 選ぶ: `selection.cardIndex` と `selection.operator`。合わせた後は、できた札が選ばれたまま残る。
- 合わせる: `event.type === "merged"`。`first` と `second` が合わせる前の札、`result` ができた札。できた札は `secondIndex` に残り、`firstIndex` は空く。合わさる音は、押してから約120ミリ秒で鳴る。
- 待った: `event.type === "undone"`。`undone` が `first` と `second` に分かれて戻る。
- 24以外で終わった: `stuck`。残った1枚を、行き止まりと分かる姿にする。文では知らせない。
- 途中で合っているか、もう24を作れないかは、色でも動きでもほのめかさない。
- クリア: `clearing` が `true` になり、`finished` に24の札と場所が入る。`cards` にも残っている。音は、押してから約0.7秒・0.8秒・0.9秒で段が上がり、約1.0秒で仕上げが鳴る。
- 動きを減らす設定: `reducedMotion`。動かさずに、できた姿をすぐ見せる。
- 地: 見出しの上の帯は `ground.color` の単色で、`Backdrop` の絵はその下に隠れる。絵の上端は同じ色から始める。画面の下端 12px も単色の帯になるので、絵の下端の色が違うときは `ground.bottomColor` を合わせる。暗い地では `tone: "dark"` にする。

## 大きさの下限

画面からはみ出さず、次を下回らない（幅×高さ、px）。

| 端末 | 盤面全体（目標・札・記号） | 札 | 記号 |
|---|---|---|---|
| iphone-16 | 361×445.8 | 164.3×122.7 | 82.1×52.3 |
| iphone-6 | 343×423.6 | 156.1×116.6 | 78×49.7 |
| pc | 492.3×608 | 224×167.4 | 112×71.4 |

`Board` の親は `container-type: size` なので、`min(100cqw, 100cqh * 幅/高さ, 40rem)` で幅を決めると、どの端末にも収まる（見本を参照）。
右下の切り替えは試作のためのもので、待ったの右の空きに出る。

## 確かめ方

開発サーバーは http://127.0.0.1:3130 で動いている（止めない）。

```sh
node /tmp/make-24/bu/shoot.cjs <出力先> world=<記号> [端末,端末]
```

始め・選んだ所・合わせる途中・合わせた後・クリアの途中・完成を撮り、札と記号の大きさ（`card`・`op`・`board`）、はみ出し（`overflow`）、エラー（`ERR`）を出す。

```sh
bun run --cwd /tmp/make-24/brush/frontend typecheck
cd /tmp/make-24/brush/frontend && bunx biome check --write src/games/make-24/ui/worlds/world-<記号>
```
