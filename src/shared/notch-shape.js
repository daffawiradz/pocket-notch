/* Pocket Notch - satu kontur untuk bahu, badan, dan border notch.
   Geometry murni agar dapat diuji dengan Node tanpa DOM/Electron. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.NOTCH_SHAPE = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const fixed = (v) => Number(v.toFixed(3));
  function shape(width, height, ear = 14, radius = 18) {
    const w = Math.max(1, Number(width) || 1);
    const h = Math.max(1, Number(height) || 1);
    const e = Math.max(0, Math.min(36, Number(ear) || 0));
    const r = Math.max(0, Math.min(w / 2, h / 2, Number(radius) || 0));
    const full = w + 2 * e;
    const a = fixed(e), b = fixed(e + w), right = fixed(full);
    const bottom = fixed(h), shoulder = fixed(Math.min(h, e));
    const c1 = fixed(e * .58), c2 = fixed(e * .43);
    const rc1 = fixed(full - e * .58);
    const midLeft = fixed(e + r), midRight = fixed(e + w - r);
    const sideEnd = fixed(h - r);
    // Kedua kurva leher secara matematis merupakan satu lintasan,
    // bukan dua shape yang ditempel ke panel.
    const outline = `M 0 0 C ${c1} 0 ${a} ${c2} ${a} ${shoulder}` +
      ` L ${a} ${sideEnd} Q ${a} ${bottom} ${midLeft} ${bottom}` +
      ` L ${midRight} ${bottom} Q ${b} ${bottom} ${b} ${sideEnd}` +
      ` L ${b} ${shoulder} C ${b} ${c2} ${rc1} 0 ${right} 0`;
    const fill = outline + ` L 0 0 Z`;
    return { viewBox: `0 0 ${fixed(full)} ${bottom}`, fill, outline, fullWidth: full };
  }
  return Object.freeze({ shape });
});
