/**
 * プレイヤーに見せる文言は、すべてこのファイルに置く（DESIGN.md §12）。
 * 他のファイルに日本語の文字列を直接書かない（tests/copy.test.mjs が確かめる）。
 */

export const TITLE = "竹馬かけっこ";

/** 文節の切れ目（改行してよい所）。画面の長い文は、これでつなぐ（CSS は word-break: keep-all で、ここ以外では折り返さない）。 */
const Z = "\u200b";
const ph = (...parts) => parts.join(Z);

export const S = {
  title: {
    heading: TITLE,
    lead: ph("左右の親指で", "竹馬を交互に出して、", "校庭を走ります。", "同じテンポで", "たたくほど、", "速く進みます。"),
    note: ph("一本橋の場所と長さは、", "日によって変わります。", "ほかは毎日同じで、", "1回はおよそ1分です。"),
    mapHeading: "今日の一本橋",
    run: "はしる",
    practice: "れんしゅう",
    how: "遊び方",
  },
  how: {
    heading: "遊び方",
    cards: [
      ph("左の親指は左の竹馬、", "右の親指は右の竹馬です。", "画面の下を", "ちょんとたたくと、", "その足が前に出ます。"),
      ph("左、右、左、右と、", "同じテンポで", "交互にたたきましょう。", "トン、トンという合図に", "合わせると、", "まっすぐ速く進みます。"),
      ph("同じ足を続けたり、", "両方いっしょにたたくと、", "ぐらついて転びます。", "転んでも、", "3秒ほどで乗り直せます。"),
      ph("ぐらついたら、", "指を画面に", "押さえたままにしてみましょう。", "体が戻って、", "落ち着きます。", "押さえているあいだは、", "進む速さが落ちます。"),
    ],
    bridge: ph("橋の上は、", "歩幅が大きいと揺れます。", "合図が速くなったら、", "小刻みに速くたたきましょう。"),
    next: "つぎへ",
    prev: "まえへ",
    close: "とじる",
    start: "はしる",
  },
  hud: {
    wobble: "ぐらつき",
    padL: "左の竹馬",
    padR: "右の竹馬",
    bridgeFlag: "ここから橋",
    bridgeHint: "小刻みに速く",
    braceHint: "体を戻しています",
    cue: "合図",
    cueStateOn: "合図 あり",
    cueStateOff: "合図 なし",
    mihon: "見本",
    best: "今日のベスト",
    prevBest: "前の日のベスト",
    fell: "転んだ！",
    stand: "立てる！",
    seconds: "秒",
    countdown: ["3", "2", "1", "どん！"],
    mute: "音を消す",
    unmute: "音を出す",
    cueOn: "合図を消す",
    cueOff: "合図を出す",
    quit: "やめる",
    quitConfirm: "もう一度",
  },
  result: {
    heading: "ゴール！",
    timeupHeading: "時間切れ",
    practiceHeading: "れんしゅう",
    falls: "転んだ回数",
    newBest: "自己ベスト！",
    again: "もう一度",
    toTitle: "タイトルへ",
    share: "共有する",
    shareX: "Xで共有",
    shareLine: "LINEで共有",
    toRun: "今日のコースへ",
    againPractice: "もう一度れんしゅう",
    practiceTip: ph("うまく走れたら、", "「今日のコースへ」\u2060で", "挑戦しましょう。"),
    gradeHeading: "等級",
  },
  practice: {
    heading: "れんしゅう",
    body: ph("橋のない直線です。", "記録は残りません。", "交互にたたいて、", "合図に合わせてみましょう。"),
    go: "はじめる",
  },
  portrait: {
    heading: "横向きにしてね",
    body: ph("携帯を横向きにして、", "両手の親指で遊びます。"),
  },
  grades: {
    kaze: "風のよう",
    karoyaka: "軽やか",
    shikkari: "しっかり",
    yochiyochi: "よちよち",
    yukkuri: "ゆっくりゴール",
    timeup: "時間切れ",
  },
  aria: {
    canvas: "プレイ画面。画面の左右の下を、左、右、左、右と交互にたたいて、竹馬を進めます。",
  },
};

export function fmtTime(sec) {
  const n = Math.max(0, Number(sec) || 0);
  return `${n.toFixed(1)}`;
}

export function timeText(sec) {
  return `${fmtTime(sec)}${S.hud.seconds}`;
}

export function fallsText(n) {
  return `${S.result.falls} ${Math.max(0, Math.floor(Number(n) || 0))}回`;
}

export function gradeLabel(id) {
  return S.grades[id] || S.grades.yukkuri;
}

/** 差の秒を 0.1 秒に丸め、丸めて 0 なら「同じ」。 */
function tenth(d) {
  const r = Math.round(Math.abs(Number(d) || 0) * 10) / 10;
  return r;
}

/** diff = 自分 − 相手（秒）。負なら自分のほうが速い。 */
export function diffMihonText(diff) {
  const r = tenth(diff);
  if (r === 0) return "見本と同じ";
  return diff < 0 ? `見本より ${r.toFixed(1)}秒 速い` : `見本より ${r.toFixed(1)}秒 遅い`;
}

export function diffBestText(diff, label = S.hud.best) {
  if (diff == null || !Number.isFinite(diff)) return "";
  const r = tenth(diff);
  if (r === 0) return `${label}と同じ`;
  return diff < 0 ? `${label}より ${r.toFixed(1)}秒 速い` : `${label}より ${r.toFixed(1)}秒 遅い`;
}

export function timeupText(distanceRun, courseLength) {
  const left = Math.max(0, Math.ceil((Number(courseLength) || 0) - (Number(distanceRun) || 0)));
  return `時間切れです。${Z}ゴールまで あと ${left}m でした。`;
}

/** 前方・後方の印。d = 相手の位置 − 自分の位置（m）。正なら前。 */
export function aheadText(label, d) {
  const r = Math.round(Math.abs(Number(d) || 0));
  return `${label} ${d >= 0 ? "+" : "−"}${r}m`;
}

export function remainText(m) {
  return `あと ${Math.max(0, Math.ceil(Number(m) || 0))}m`;
}

export function fallCountdown(fallT) {
  const n = Math.ceil(Math.max(0, Number(fallT) || 0));
  return `あと ${n}秒`;
}

export function shareLine(dateObj, time, gradeId) {
  const m = Number(dateObj?.month) || 0;
  const d = Number(dateObj?.day) || 0;
  return `${TITLE} ${m}/${d} ${fmtTime(time)}秒（${gradeLabel(gradeId)}）`;
}

export function bridgeMapLabel(course) {
  if (!course?.bridge) return "";
  return `${Math.round(course.bridge.start)}m 〜 ${Math.round(course.bridge.start + course.bridge.len)}m`;
}
