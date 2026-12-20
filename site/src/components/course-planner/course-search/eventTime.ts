/**
 * This file is part of Jupiterp. For terms of use, please see the file
 * called LICENSE at the top level of the Jupiterp source tree (online at
 * https://github.com/atcupps/Jupiterp/LICENSE).
 */

export function toMinutes(time: string) {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

export function toTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

export function parseTime(text: string) {
  const match = text.trim().match(/^(\d{1,2})(?::?(\d{2}))?\s*([ap]m?)?$/i);
  if (!match) return '';
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  const period = match[3]?.toLowerCase();
  if (hour > 23 || minute > 59) return '';
  if (period) {
    if (hour < 1 || hour > 12) return '';
    hour = (hour % 12) + (period.startsWith('p') ? 12 : 0);
  } else if (hour >= 1 && hour <= 7 && !match[1].startsWith('0')) {
    hour += 12;
  }
  return toTime(hour * 60 + minute);
}

export function endMinutes(start: string, end: string) {
  return toMinutes(end) + (start && end < start ? 1440 : 0);
}
