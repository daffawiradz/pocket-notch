/* Pure content-width calculation for P-Notch mini player (renderer + Node tests). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MINI_LAYOUT = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const finite = (n) => Number.isFinite(Number(n)) ? Math.max(0, Number(n)) : 0;
  function measure({ labelWidth = 0, fixedWidths = [], gap = 0, paddingLeft = 0,
                     paddingRight = 0, maxWidth = 560 } = {}) {
    const widths = (Array.isArray(fixedWidths) ? fixedWidths : []).map(finite);
    const items = widths.length + 1; // judul lagu/lirik selalu satu item flex
    const total = widths.reduce((sum, w) => sum + w, 0) +
      Math.max(26, finite(labelWidth)) +
      Math.max(0, items - 1) * finite(gap) +
      finite(paddingLeft) + finite(paddingRight) + 8; // breathing room / subpixel rounding
    const upper = Math.max(148, finite(maxWidth) || 560);
    return Math.round(Math.min(upper, Math.max(148, Math.ceil(total))));
  }
  return { measure };
});
