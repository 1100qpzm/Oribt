(() => {
  'use strict';

  const PLUS_THRESHOLD = 0.6;
  const LEVEL_NAMES = [[], ['easy'], ['basic'], ['advanced'], ['expert'], ['master'], ['remaster'], ['utage', 'original']];

  function withoutComments(text) {
    return text.replace(/\|\|[^\r\n]*/g, '').trim();
  }

  function parseLevel(raw) {
    if (typeof raw !== 'number' && typeof raw !== 'string') return null;
    const token = withoutComments(String(raw).normalize('NFKC'));
    const plus = /^(\d+)\s*\+$/.exec(token);
    const decimal = /^\d+(?:\.\d+)?$/.test(token);
    const value = plus ? Number(plus[1]) + PLUS_THRESHOLD : decimal ? Number(token) : NaN;
    return value > 0 && value < 100 ? value : null;
  }

  function formatLevel(value) {
    if (!Number.isFinite(value)) return '';
    const tenths = Math.round(value * 10);
    const base = Math.floor(tenths / 10);
    return String(base) + (tenths % 10 >= PLUS_THRESHOLD * 10 ? '+' : '');
  }

  function libraryLevel(levels, slot) {
    const numbered = parseLevel(levels?.[slot]);
    if (numbered !== null) return numbered;

    const aliases = LEVEL_NAMES[slot] || [];
    const entries = Object.entries(levels || {});
    for (const alias of aliases) {
      const canonical = parseLevel(levels?.[alias]);
      if (canonical !== null) return canonical;
      for (const [key, raw] of entries) {
        const name = key.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g, '');
        if (name !== alias) continue;
        const value = parseLevel(raw);
        if (value !== null) return value;
      }
    }
    return null;
  }

  function chartFields(raw, override) {
    const levelSource = String(raw ?? '');
    const levelValue = parseLevel(override) ?? parseLevel(raw);
    return {level:formatLevel(levelValue), levelValue, levelSource};
  }

  function chartSlots(fields) {
    const slots = new Map();
    for (const [key, raw] of fields) {
      const match = /^inote_(\d+)$/.exec(key);
      const index = match && Number(match[1]);
      if (!Number.isSafeInteger(index) || index < 1) continue;

      const chartText = raw.trim();
      if (/^E?$/i.test(withoutComments(chartText))) continue;
      slots.set(index, chartText);
    }
    return [...slots].sort(([a], [b]) => a - b);
  }

  window.OrbitMaidataLevels = Object.freeze({parseLevel, formatLevel, libraryLevel, chartFields, chartSlots});
})();
