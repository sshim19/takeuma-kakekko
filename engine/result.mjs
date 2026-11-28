import { GRADE_KARO, GRADE_SHIK, GRADE_YOCHI } from "./constants.mjs";

/** 結果と等級（タイムだけで決める）。DESIGN.md §6。diff は「自分 − 相手」（負なら自分が速い）。 */
export function gradeOf(time, mihonTime) {
  const d = time - mihonTime;
  if (d <= 0) return "kaze";
  if (d <= GRADE_KARO) return "karoyaka";
  if (d <= GRADE_SHIK) return "shikkari";
  if (d <= GRADE_YOCHI) return "yochiyochi";
  return "yukkuri";
}

/**
 * mihon: { time } または null（れんしゅうは null）。
 * best: { time, falls } または null（前のベスト。比べるのは time だけ。falls は受け取っても使わない）。
 * れんしゅう（course.practice）や mihon=null のときは gradeId / diffMihon は null、isBest は false。
 */
export function resultOf(state, mihon, best) {
  const finished = state.phase === "finished";
  const time = finished ? state.finishT : null;
  const mt = mihon && mihon.time != null ? mihon.time : null;
  const gradeId = !finished ? "timeup" : mt == null ? null : gradeOf(time, mt);
  const bt = best && best.time != null ? best.time : null;
  const practice = !!(state.course && state.course.practice);
  return {
    finished, time, falls: state.falls, distance: state.x,
    gradeId,
    diffMihon: finished && mt != null ? time - mt : null,
    diffBest: finished && bt != null ? time - bt : null,
    isBest: finished && !practice && (bt == null || time < bt),
  };
}
