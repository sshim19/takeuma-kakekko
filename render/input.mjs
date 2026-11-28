/**
 * ポインタの配線。座標・時刻・ID をそのままエンジンの pointer() へ渡すだけ。
 * 足場の判定はしない（エンジンが判定する。DESIGN.md §4）。
 */
export function createInput({ toLogical, timeOf, send, enabled }) {
  const active = new Map(); // pointerId -> 最後の座標

  function make(type, e, pt) {
    return { type, id: e.pointerId, x: pt.x, y: pt.y, t: timeOf(e) };
  }

  return {
    down(e) {
      if (!enabled()) return false;
      const pt = toLogical(e);
      if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return false;
      active.set(e.pointerId, pt);
      send(make("down", e, pt));
      if (e.cancelable) e.preventDefault();
      return true;
    },
    up(e) {
      if (!active.has(e.pointerId)) return false;
      const pt = active.get(e.pointerId);
      active.delete(e.pointerId);
      send(make("up", e, pt));
      if (e.cancelable) e.preventDefault();
      return true;
    },
    cancel(e) {
      if (!active.has(e.pointerId)) return false;
      const pt = active.get(e.pointerId);
      active.delete(e.pointerId);
      send(make("cancel", e, pt));
      if (e.cancelable) e.preventDefault();
      return true;
    },
    /** 縦向き・タブ切替などで、押さえ中の指をすべて離した扱いにする（転倒にはならない）。 */
    cancelAll(t) {
      for (const [id, pt] of active) send({ type: "cancel", id, x: pt.x, y: pt.y, t });
      active.clear();
    },
    count: () => active.size,
  };
}

/** canvas の見た目の矩形から 844×390 の論理座標へ。 */
export function clientToLogical(rect, clientX, clientY, w = 844, h = 390) {
  if (!rect || !rect.width || !rect.height) return { x: NaN, y: NaN };
  return { x: ((clientX - rect.left) / rect.width) * w, y: ((clientY - rect.top) / rect.height) * h };
}
