/**
 * This file is part of Jupiterp. For terms of use, please see the file
 * called LICENSE at the top level of the Jupiterp source tree (online at
 * https://github.com/atcupps/Jupiterp/LICENSE).
 *
 * @fileoverview Course-wide average GPAs used by the course search filter.
 *
 * The course search endpoint knows nothing about GPAs, and grade data lives in
 * its own API. Filtering a department can therefore mean a GPA for every one
 * of a few hundred courses, which is why this batches the summary endpoint
 * instead of asking one course at a time.
 *
 * This is deliberately separate from `CourseGradesStore`. That store holds the
 * per-instructor distributions a listing renders; writing a course-wide-only
 * entry there would make `loadCourseGrades` skip its own fetch and the
 * professor GPA chips would vanish.
 */

import { courseGradeSummary } from '../api/JupiterpApi';
import { hasEnoughForGpa, toDistribution } from './Grades';

/** How many course codes to request in one summary call. */
const BATCH_SIZE = 100;

/**
 * Whether a course GPA satisfies a minimum filter. A missing GPA never does:
 * a course with no usable grade data is not evidence that it clears the bar.
 */
export function meetsMinimumGpa(gpa: number | null | undefined, minGpa: number): boolean {
  return gpa != null && gpa >= minGpa;
}

/**
 * Whether a course stays visible under a minimum GPA filter.
 *
 * A lookup failure keeps the course: we do not know its GPA, and hiding it
 * would empty the results during a grades outage. A course with no usable data
 * (null) is hidden, because that is a known "no average to compare".
 */
export function keepForMinimumGpa(gpa: number | null | undefined, minGpa: number, lookupFailed: boolean): boolean {
  return lookupFailed || meetsMinimumGpa(gpa, minGpa);
}

/** Result of looking up course GPAs for a filter. */
export interface CourseGpaLookup {
  /** Average GPA per course code; null when the course has no usable data. */
  gpas: Map<string, number | null>;
  /**
   * Codes whose lookup failed. This is not the same as a null GPA: null means
   * the course has no usable grade data, while a failure means we do not know.
   * Callers can fail open on the latter so a grades outage does not silently
   * empty the course search results.
   */
  failed: Set<string>;
}

/**
 * Course code to its displayable average GPA, or null when the course has no
 * grade data or too few graded students for the average to mean anything.
 */
const gpaCache = new Map<string, number | null>();

/** In-flight batches, keyed by the joined course codes they cover. */
const inFlight = new Map<string, Promise<string[]>>();

/** @returns The codes whose lookup failed, or an empty list on success */
async function fetchBatch(codes: string[]): Promise<string[]> {
  try {
    const page = await courseGradeSummary({
      courseCodes: codes.join(','),
      limit: codes.length,
    });
    const distributions = new Map(page.data.map((row) => [row.course_code, toDistribution(row)]));

    for (const code of codes) {
      const distribution = distributions.get(code);
      const gpa = distribution != null && hasEnoughForGpa(distribution) ? distribution.gpa : null;
      // Cached even when null: a course with no usable grade data does not
      // become usable by asking again within the same page load.
      gpaCache.set(code, gpa);
    }
    return [];
  } catch (error) {
    // GPA is supplementary; a grades outage must not break course search.
    console.error('Error fetching course GPA data:', error);
    // Deliberately not cached, so the next search retries the batch.
    return codes;
  }
}

/**
 * Resolve the average GPA of each course code, fetching any that have not been
 * looked up yet. A code with no usable grade data maps to null; a code whose
 * lookup failed is reported in `failed` and also maps to null.
 *
 * @param courseCodes Course codes to look up
 */
export async function loadCourseGpas(courseCodes: readonly string[]): Promise<CourseGpaLookup> {
  const unique = [...new Set(courseCodes)];
  const missing = unique.filter((code) => !gpaCache.has(code));

  const batches: string[][] = [];
  for (let i = 0; i < missing.length; i += BATCH_SIZE) {
    batches.push(missing.slice(i, i + BATCH_SIZE));
  }

  const failedBatches = await Promise.all(
    batches.map((batch) => {
      const key = batch.join(',');
      let pending = inFlight.get(key);
      if (pending === undefined) {
        pending = fetchBatch(batch).finally(() => {
          inFlight.delete(key);
        });
        inFlight.set(key, pending);
      }
      return pending;
    })
  );

  const gpas = new Map<string, number | null>();
  for (const code of unique) {
    gpas.set(code, gpaCache.get(code) ?? null);
  }
  return { gpas, failed: new Set(failedBatches.flat()) };
}
