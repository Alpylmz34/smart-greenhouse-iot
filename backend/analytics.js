// Author: Mustafa Alp Yılmaz   AI-assisted: yes (Claude Code drafted, reviewed by author)
// Extension (L9/L10): simple, explainable analytics - no heavy ML library.
//  1. anomaly detection: z-score of the newest value against the recent window
//  2. trend: least-squares slope (units per hour) over the recent window
//  3. forecast: minutes until a value reaches a limit if the trend continues

export function mean(a) { return a.reduce((s, x) => s + x, 0) / a.length; }
export function stddev(a) {
  const m = mean(a);
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length);
}

/** @returns {{z:number, anomaly:boolean}|null}  window = previous values (without `value`) */
export function zScore(window, value, limit = 3.5) {
  if (window.length < 20) return null; // not enough history yet
  const sd = stddev(window);
  if (sd < 1e-6) return { z: 0, anomaly: false };
  const z = (value - mean(window)) / sd;
  return { z, anomaly: Math.abs(z) > limit };
}

/** points: [{t: ms, v: number}] -> slope in units per hour (least squares) */
export function slopePerHour(points) {
  if (points.length < 5) return null;
  const t0 = points[0].t;
  const xs = points.map((p) => (p.t - t0) / 3600000);
  const ys = points.map((p) => p.v);
  const mx = mean(xs), my = mean(ys);
  let num = 0, den = 0;
  for (let i = 0; i < xs.length; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  return den === 0 ? null : num / den;
}

/** minutes until `current` reaches `limit` at `slope` units/hour; null if not heading there */
export function minutesUntil(current, limit, slope) {
  if (slope === null || slope === 0) return null;
  const hours = (limit - current) / slope;
  return hours > 0 ? Math.round(hours * 60) : null;
}
