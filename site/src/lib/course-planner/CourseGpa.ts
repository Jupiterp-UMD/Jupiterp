/**
 * This file is part of Jupiterp. For terms of use, please see the file
 * called LICENSE at the top level of the Jupiterp source tree (online at
 * https://github.com/atcupps/Jupiterp/LICENSE).
 *
 * @fileoverview Course-wide average GPAs used by the course search filter.
 */

import { courseGradeSummary } from '../api/JupiterpApi';
import { hasEnoughForGpa, toDistribution } from './Grades';

const BATCH_SIZE = 100;

export function meetsMinimumGpa(gpa: number | null | undefined, minGpa: number): boolean {
  return gpa != null && Number(gpa.toFixed(2)) >= minGpa;
}

// Keep courses on lookup failure, but hide those with no usable GPA.
export function keepForMinimumGpa(gpa: number | null | undefined, minGpa: number, lookupFailed: boolean): boolean {
  return lookupFailed || meetsMinimumGpa(gpa, minGpa);
}

export interface CourseGpaLookup {
  gpas: Map<string, number | null>;
  failed: Set<string>;
}

// CourseGradesStore also needs instructor grades, so keep course averages separate.
const gpaCache = new Map<string, number | null>();

const inFlight = new Map<string, Promise<string[]>>();

async function fetchBatch(codes: string[]): Promise<string[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const page = await courseGradeSummary({ courseCodes: codes.join(','), limit: codes.length }, (url, init) =>
      fetch(url, { ...init, signal: controller.signal })
    );
    const distributions = new Map(page.data.map((row) => [row.course_code, toDistribution(row)]));

    for (const code of codes) {
      const distribution = distributions.get(code);
      const gpa = distribution != null && hasEnoughForGpa(distribution) ? distribution.gpa : null;
      gpaCache.set(code, gpa);
    }
    return [];
  } catch (error) {
    console.error('Error fetching course GPA data:', error);
    return codes;
  } finally {
    clearTimeout(timer);
  }
}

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
