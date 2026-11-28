/** 定数。DESIGN.md §3 / §8.6。調整してよい範囲は §8.6（変えたら全ゲートを測り直す）。 */
export const VIEW_W = 844;
export const VIEW_H = 390;
export const DT = 1 / 60;
export const PAD_SPLIT_X = 422;
export const PAD_MIN_Y = 130;
export const COURSE_LENGTH = 165;
export const PRACTICE_LENGTH = 60;
export const REMOUNT = 3.0;
export const CAP = 120;

// 速さ
export const T_STAR = 0.46;
export const SIG = 0.464;
export const VMAX = 3.496;
export const K = 0.459;
// リズムがずれたときの足のぶれ（1 + KICK × ずれ）。遅れ（1拍ぬけ）はゆるく、せっかちな踏みはきびしく
export const KICK_EARLY = 2.032;
export const KICK_LATE = 0.91;
export const KICK_KNEE = 0;
// 地面
export const LAM = 0.665;
export const CATCH = 0.842;
// 一本橋の上
export const LAM_BR = 1.784;
export const CATCH_BR = 0.577;
export const BR_STRIDE = 1.438;
export const BR_FALL = 0.85;
// 押さえる
export const LEAN_AFTER = 0.18;
// 長く押さえて立て直したとき（HOLD_CREDIT 秒以上）だけ、そのあと PAUSE_MIN 秒以上あいて踏む次の1歩から「立て直し」の猶予を与える
export const HOLD_CREDIT = 0.35;
export const PAUSE_MIN = 0.8;
export const LEAN_RATE = 0.95;
export const BRACE = 0.13;
export const BRAKE_TAU = 0.45;
// 判定
export const SIMUL = 0.09;
export const BOUNCE = 0.11;

// 橋の日次の範囲
export const BRIDGE_START_MIN = 55;
export const BRIDGE_START_RANGE = 46; // 55..100
export const BRIDGE_LEN_MIN = 7;
export const BRIDGE_LEN_RANGE = 5; // 7..11

// 合図の間隔（秒）
export const CUE_BASE = 0.48;
export const CUE_BRIDGE = 0.33;

// 見本
export const MIHON_INTERVAL = 0.506;
export const MIHON_JIT = 0.045;
export const MIHON_DRIFT = 0.004;

// 等級（見本との差 秒）: 見本以下 = 風のよう、+GRADE_KARO まで = 軽やか、+GRADE_SHIK まで = しっかり、+GRADE_YOCHI まで = よちよち
export const GRADE_KARO = 8;
export const GRADE_SHIK = 21;
export const GRADE_YOCHI = 35;
