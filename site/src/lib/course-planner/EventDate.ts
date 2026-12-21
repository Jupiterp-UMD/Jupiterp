/**
 * This file is part of Jupiterp. For terms of use, please see the file
 * called LICENSE at the top level of the Jupiterp source tree (online at
 * https://github.com/atcupps/Jupiterp/LICENSE).
 */

export function eventEndDate(start: string, endHour: number) {
  if (endHour < 24) return start;
  const date = new Date(Date.UTC(Number(start.slice(0, 4)), Number(start.slice(4, 6)) - 1, Number(start.slice(6)) + 1));
  return date.toISOString().slice(0, 10).replaceAll('-', '');
}
