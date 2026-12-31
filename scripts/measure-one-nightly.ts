// قد چیدمان تحلیل یک شب را از /tmp/na-one.txt می‌خواند — فقط عدد
import { readFileSync } from 'node:fs';
import { parseNightlySections, layoutNightlyImage, NIGHTLY_IMG_MAX_H } from '../bot/nightly-image';

const text = readFileSync('/tmp/na-one.txt', 'utf8');
const split = text.indexOf('🧷');
const body = split >= 0 ? text.slice(0, split) : text;
const parsed = parseNightlySections(body);
const input = {
  date: { weekdayFa: 'شنبه', shamsi: '۱ دی', miladi: '2026-12-31', Gregorian: '' } as never,
  title: parsed.title,
  sections: parsed.sections,
  eventsCount: 33,
  timeLabel: '۲۲:۰۰',
};
const normal = layoutNightlyImage(input, false);
const compact = layoutNightlyImage(input, true);
const lines = parsed.sections.reduce((s, x) => s + x.lines.length, 0);
const ev = parsed.sections.find((s) => s.key === 'events');
console.log(
  `sections=${parsed.sections.length} lines=${lines} events=${ev ? ev.lines.length : 0} | normal=${normal.height}px compact=${compact.height}px | cap=${NIGHTLY_IMG_MAX_H} | picks=${normal.height <= NIGHTLY_IMG_MAX_H ? 'normal' : compact.height <= NIGHTLY_IMG_MAX_H ? 'compact' : 'NULL'}`,
);
