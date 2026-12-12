// Author: Mustafa Alp Yılmaz   AI-assisted: yes (Claude Code drafted, reviewed by author)
import test from 'node:test';
import assert from 'node:assert/strict';
import { zScore, slopePerHour, minutesUntil } from './analytics.js';

test('zScore flags a spike and ignores normal noise', () => {
  const win = Array.from({ length: 40 }, (_, i) => 24 + (i % 3) * 0.1);
  assert.equal(zScore(win, 24.1).anomaly, false);
  assert.equal(zScore(win, 40).anomaly, true);
  assert.equal(zScore(win.slice(0, 5), 99), null);
});

test('slope and forecast', () => {
  // soil falling 12 %/hour
  const pts = Array.from({ length: 10 }, (_, i) => ({ t: i * 360000, v: 60 - i * 1.2 }));
  const s = slopePerHour(pts);
  assert.ok(Math.abs(s + 12) < 0.01);
  assert.equal(minutesUntil(49.2, 30, s), 96);
  assert.equal(minutesUntil(49.2, 80, s), null); // moving away from the limit
});
