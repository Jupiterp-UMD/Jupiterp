/**
 * This file is part of Jupiterp. For terms of use, please see the file
 * called LICENSE at the top level of the Jupiterp source tree (online at
 * https://github.com/atcupps/Jupiterp/LICENSE).
 */

import type { StoredSchedule } from '../../types';

/**
 * Ensure that a schedule name is unique by appending another string if
 * necessary.
 *
 * @param schedules The schedules to compare `defaultName` with
 * @param uniquifier The string to append to the beginning
 * @returns A unique schedule name based on `defaultname`
 */
export function uniqueScheduleName(defaultName: string, uniquifier: string, schedules: StoredSchedule[]): string {
  const taken = new Set(schedules.map((schedule) => schedule.scheduleName));
  let name = defaultName;
  while (taken.has(name)) name = uniquifier + name;
  return name;
}

/**
 * The first numbered name of the form `base`, `base 2`, `base 3`, … not taken
 * by an existing schedule. With `alwaysNumber`, counting starts at `base 1`
 * and the bare `base` is never used.
 *
 * @param base The name to uniquify, e.g. "Shared schedule"
 * @param existing The schedules whose names are already taken
 * @param alwaysNumber Whether the first candidate is `base 1` instead of `base`
 */
export function uniqueNumberedName(base: string, existing: StoredSchedule[], alwaysNumber: boolean = false): string {
  const taken = new Set(existing.map((s) => s.scheduleName));
  if (!alwaysNumber && !taken.has(base)) {
    return base;
  }
  let n = alwaysNumber ? 1 : 2;
  while (taken.has(`${base} ${n}`)) {
    n++;
  }
  return `${base} ${n}`;
}
