# 竹馬かけっこ

運動会の竹馬競走。左の親指が左の竹馬、右の親指が右の竹馬。画面の下を短くたたくと、その足が前に出ます。左・右・左・右と同じテンポで交互にたたくと、まっすぐ速く進みます。同じ足を続けたり、両方いっしょにたたくと、ぐらついて転びます。携帯横向き（844×390）、親指2本、静的 HTML + ES modules + `<canvas>`。ビルドなし。

設計は [DESIGN.md](DESIGN.md)。このファイルは、ゲームの概要と **エンジン（`engine/`）の使い方** です。画面の操作の節は `render/README.md` にあります。

## 遊び方の要点

- 1回はおよそ1分。コースは校庭の直線 165m と、途中の一本橋 1本。毎日変わるのは橋の位置と長さだけ（シード `takeuma-kakekko:YYYY-MM-DD`、JST）。
- 勝ち負けはゴールまでのタイムだけ。点数はありません。転ぶと3秒の乗り直しで、タイムに響きます。
- 相手は2つの影: **見本**（安定したリズムで走る、毎日同じ）と **今日のベスト**（今日まだ走っていなければ、前の日のベスト）。
- 速さの源はリズムのそろい。連打・押しっぱなし・片足だけ・同時打ちに速さの抜け道はありません（`tests/exploits.test.mjs`）。
- 押さえっぱなし（0.18秒以上）は「体を寄せる」操作。ぐらつきを戻せますが、そのあいだ進む速さは落ちます。0.35秒より長く押さえて立て直したあと、0.9秒以上あけて踏む1歩目だけ、リズムのずれをとがめません（毎歩の長押しでは猶予は出ません）。
- 一本橋は歩幅が大きいと揺れます。橋の手前で合図が速くなるので、小刻みに速くたたきます。

## エンジンの使い方

`engine/` は決定的で DOM を使いません（`Math.random`・`Date`・`localStorage` なし）。時間はすべて呼び出し側が渡す秒（「どん」からの経過）です。

```js
import { courseFor, practiceCourse, cueInterval } from "./engine/course.mjs";
import { createRun, pointer, advance, view, drainEvents } from "./engine/sim.mjs";
import { mihonRun, traceOf, ghostAt } from "./engine/ghost.mjs";
import { resultOf } from "./engine/result.mjs";

const course = courseFor("2026-11-28");        // { dateStr, length:165, bridge:{ start, len }, practice:false }
const run = createRun(course);                  // t = 0 が「どん」
pointer(run, { type: "down", id: 1, x: 200, y: 300, t: 0.9 });   // "down" | "up" | "cancel"
advance(run, 1.0);                              // t まで 1/60 秒刻みで進める（何回に分けても同じ結果。逆行は無視）
const v = view(run);                            // 読み取り専用の写し
for (const e of drainEvents(run)) { /* 音・揺れ・演出 */ }
```

- `pointer()` は内部で先に `advance(state, ev.t)` を呼びます。足場の判定（左半分 x < 422 が左、右半分が右、y ≥ 130 だけ有効）はエンジンが行い、描画側や `play.mjs` は判定しません。
- 足が出るのは `down` の瞬間。同じ側にすでに指があるときの2本目の `down` は無視。離すまでは元の足のまま。`cancel` は `up` と同じで転倒にしません。
- 縦向き・タブ切替のあいだは `advance` を呼ばなければ、時間も乗り直しの残りも進みません（再開時は呼び出し側が時刻を連続させる）。
- `view(state)`: `phase`（`run|fallen|finished|timeup`）、`t, x, v, speed01`、`lean`（-1..1、右が正）、`danger`、`rhythm`、`nextSide, lastSide, sinceStep`、`held, braced`、`onBridge, bridgeProgress`、`stride`、`fallT, falls, finishT`。
- `drainEvents(state)`（呼ぶと空になる）: `step`、`stumble`、`fall`（cause: `simul|same|balance|bridge`）、`remount`、`bridge-enter|bridge-exit`、`finish`、`timeup`。
- 見本: `mihonRun(course)` → `{ time, trace }`。決まったスクリプト（基本の間隔 0.50 秒、乱れ 4.5%、シードは `takeuma-kakekko:mihon:YYYY-MM-DD`）を本物のエンジンへ通して作ります（読み込み時に1回、数 ms）。
- 軌跡: `traceOf(state)` → `{ v:1, dt:0.1, xs, steps, falls, time, length }`（JSON にできる）。`ghostAt(trace, t)` → `{ x, lastSide, stepAge, fallen }`。
- `resultOf(state, mihon, best)` → `{ finished, time, falls, distance, gradeId, diffMihon, diffBest, isBest }`。`diff*` は「自分 − 相手」（負なら自分が速い）。等級は `kaze`（見本以下）/ `karoyaka`（+5秒まで）/ `shikkari`（+17秒）/ `yochiyochi`（+35秒）/ `yukkuri`、時間切れは `timeup`。

物理（傾きは放っておくと伸びる、足を出すとテンポのずれに応じて揺れる、速さはテンポの山 `T_STAR`、橋の上は歩幅の2乗で揺れる、押さえると体が戻って遅くなる）は DESIGN.md §3 のとおりです。定数は `engine/constants.mjs`。

## テスト

```
node --test
```

| ファイル | 内容 |
| --- | --- |
| `tests/engine.test.mjs` | 乱数、`courseFor`、§3 の検算、決定性、転倒と乗り直し、`cueInterval`、`advance` の分割不変 |
| `tests/input.test.mjs` | 足場の割り当て、離すまで元の足、2本目の無視、同時打ち、押さえ、`cancel` |
| `tests/ghost.test.mjs` | M1〜M4、軌跡、`ghostAt`、`resultOf`、H3 |
| `tests/bots.mjs` / `bots.test.mjs` | 正直なボット（`pointer` / `advance` / `view` / `cueInterval` だけ）。ボットの数字は DESIGN §9 の表のまま |
| `tests/gates.test.mjs` | N、S、O、G（300 走） |
| `tests/exploits.test.mjs` / `gate-sim.mjs` | E1〜E10、B1、B2 |
| `tests/hold.test.mjs` | L1、L2 |
| `tests/sensitivity.test.mjs` | H1、H2 |

ゲートを外れたときに動かしてよいのは `engine/constants.mjs` の定数だけ（範囲は DESIGN §8.6）。ボットは動かしません。

## 設計からの差

DESIGN と違う点・実測は `tests/` の出力と、フェーズ2の報告にあります。要点:

- 定数: `SIG 0.50`、`VMAX 3.45`、`K 0.47`、`CATCH 0.66`、`LAM 0.70`、`LEAN_RATE 0.80`（いずれも §8.6 の範囲内）。
- E10 の公式は、フェーズ2で測った形（どの型でも最短は見本 −6 秒より速くならない。速さの順は理論最短 < 見本 < 熟練の平均）。初稿の「見本 −3 秒」は M1・M3・E1 と同時には成り立たない（一定間隔 0.46 秒の機械的な入力が約 49.2 秒、見本が約 53.5 秒）ため、差し替えています。
- E8（乱れたテンポ）は、1200 走のうち約 6% が打ち切り直前（116〜119 秒、転倒 5 回）に偶然ゴールします。「110 秒より前にはゴールしない・完走 6% 以下」で確かめています。
- 押さえの効果: 通常のボットの押さえ（歩の瞬間に傾きが大きいとき）は出番がほぼなく、結果は変わりません。ひと休みの場面（1〜2 秒止まる）では、押さえたままにすると転倒が約 1/2〜1/5 に減ります。
