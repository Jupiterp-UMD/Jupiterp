/**
 * This file is part of Jupiterp. For terms of use, please see the file
 * called LICENSE at the top level of the Jupiterp source tree (online at
 * https://github.com/atcupps/Jupiterp/LICENSE).
 */
import { beforeEach, expect, vi, test } from 'vitest';
import { courseGradeSummary } from '../api/JupiterpApi';
import type { CourseGradeSummary } from '../api/types';
import { keepForMinimumGpa, loadCourseGpas, meetsMinimumGpa } from './CourseGpa';

vi.mock('../api/JupiterpApi', () => ({ courseGradeSummary: vi.fn() }));

const summary = vi.mocked(courseGradeSummary);

beforeEach(() => {
  vi.clearAllMocks();
});

function courseRow(courseCode: string, gpa: number | null, graded: number): CourseGradeSummary {
  return {
    course_code: courseCode,
    gpa,
    graded,
    total: graded,
    term_count: 1,
    first_term: 202001,
    last_term: 202001,
  } as CourseGradeSummary;
}

test('batches course codes and applies the minimum graded threshold', async () => {
  summary.mockResolvedValue({
    data: [courseRow('BATCH101', 3.4, 100), courseRow('BATCH102', 3.9, 5)],
    total: null,
  });

  const { gpas, failed } = await loadCourseGpas(['BATCH101', 'BATCH102', 'BATCH103']);

  expect(summary).toHaveBeenCalledTimes(1);
  expect(summary).toHaveBeenCalledWith({ courseCodes: 'BATCH101,BATCH102,BATCH103', limit: 3 }, expect.any(Function));
  expect(gpas.get('BATCH101')).toBe(3.4);
  // Too few graded students for the average to mean anything.
  expect(gpas.get('BATCH102')).toBeNull();
  // No grade data for this course at all.
  expect(gpas.get('BATCH103')).toBeNull();
  expect(failed.size).toBe(0);
});

test('reuses cached GPAs instead of asking again', async () => {
  summary.mockResolvedValue({ data: [courseRow('CACHE201', 2.8, 50)], total: null });

  await loadCourseGpas(['CACHE201']);
  const { gpas } = await loadCourseGpas(['CACHE201']);

  expect(summary).toHaveBeenCalledTimes(1);
  expect(gpas.get('CACHE201')).toBe(2.8);
});

test('reports failed codes separately from courses with no grade data', async () => {
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
  summary.mockRejectedValue(new Error('offline'));

  const { gpas, failed } = await loadCourseGpas(['OFFLINE301']);

  expect(gpas.get('OFFLINE301')).toBeNull();
  expect(failed.has('OFFLINE301')).toBe(true);
  expect(logged).toHaveBeenCalled();
});

test('a stalled lookup times out and can be retried', async () => {
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal(
    'fetch',
    (_url: string, { signal }: RequestInit) =>
      new Promise((_resolve, reject) => signal?.addEventListener('abort', () => reject(signal.reason)))
  );
  try {
    summary.mockImplementationOnce(async (_, request) => (await request!('/grades')).json());
    const pending = loadCourseGpas(['SLOW101']);
    await vi.advanceTimersByTimeAsync(10_000);
    expect((await pending).failed.has('SLOW101')).toBe(true);
    summary.mockResolvedValueOnce({ data: [courseRow('SLOW101', 3.2, 100)], total: null });
    expect((await loadCourseGpas(['SLOW101'])).gpas.get('SLOW101')).toBe(3.2);
  } finally {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});

test('reports only the codes in a batch that failed', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const codes = Array.from({ length: 250 }, (_, i) => `PARTIAL${String(i).padStart(3, '0')}`);
  summary.mockImplementation(async (cfg) => {
    const requested = cfg.courseCodes.split(',');
    if (requested[0] === 'PARTIAL000') {
      throw new Error('offline');
    }
    return { data: requested.map((code) => courseRow(code, 3.0, 100)), total: null };
  });

  const { gpas, failed } = await loadCourseGpas(codes);

  expect(failed.size).toBe(100);
  expect(failed.has('PARTIAL000')).toBe(true);
  expect(failed.has('PARTIAL099')).toBe(true);
  expect(failed.has('PARTIAL100')).toBe(false);
  expect(gpas.get('PARTIAL000')).toBeNull();
  expect(gpas.get('PARTIAL100')).toBe(3.0);
  expect(gpas.get('PARTIAL249')).toBe(3.0);
});

test('splits a large lookup into batches the API can handle', async () => {
  const codes = Array.from({ length: 250 }, (_, i) => `SPLIT${String(i).padStart(3, '0')}`);
  summary.mockImplementation(async (cfg) => {
    const requested = cfg.courseCodes.split(',');
    return { data: requested.map((code) => courseRow(code, 3.0, 100)), total: null };
  });

  const { gpas } = await loadCourseGpas(codes);

  expect(summary).toHaveBeenCalledTimes(3);
  const batchSizes = summary.mock.calls.map(([cfg]) => cfg.courseCodes.split(',').length);
  expect(batchSizes).toEqual([100, 100, 50]);
  expect(gpas.size).toBe(250);
  expect(gpas.get('SPLIT000')).toBe(3.0);
  expect(gpas.get('SPLIT249')).toBe(3.0);
});

test('shares one request between concurrent lookups for the same codes', async () => {
  let release!: (page: { data: CourseGradeSummary[]; total: null }) => void;
  summary.mockReturnValue(
    new Promise((resolve) => {
      release = resolve;
    })
  );

  const first = loadCourseGpas(['INFLIGHT401']);
  const second = loadCourseGpas(['INFLIGHT401']);
  release({ data: [courseRow('INFLIGHT401', 3.1, 100)], total: null });

  const [a, b] = await Promise.all([first, second]);

  expect(summary).toHaveBeenCalledTimes(1);
  expect(a.gpas.get('INFLIGHT401')).toBe(3.1);
  expect(b.gpas.get('INFLIGHT401')).toBe(3.1);
});

test('asks for each duplicate course code only once', async () => {
  summary.mockResolvedValue({ data: [courseRow('DUPLICATE501', 3.2, 100)], total: null });

  await loadCourseGpas(['DUPLICATE501', 'DUPLICATE501', 'DUPLICATE501']);

  expect(summary).toHaveBeenCalledWith({ courseCodes: 'DUPLICATE501', limit: 1 }, expect.any(Function));
});

test('a course GPA meets a minimum filter only when it exists and is high enough', () => {
  expect(meetsMinimumGpa(2.997, 3.0)).toBe(true);
  expect(meetsMinimumGpa(2.994, 3.0)).toBe(false);
  expect(meetsMinimumGpa(3.0, 3.0)).toBe(true);
  expect(meetsMinimumGpa(3.1, 3.0)).toBe(true);
  expect(meetsMinimumGpa(2.9, 3.0)).toBe(false);
  expect(meetsMinimumGpa(null, 3.0)).toBe(false);
  expect(meetsMinimumGpa(undefined, 3.0)).toBe(false);
});

test('a lookup failure keeps a course, while missing data hides it', () => {
  // We do not know the GPA, so the course must not vanish on an outage.
  expect(keepForMinimumGpa(null, 3.0, true)).toBe(true);
  expect(keepForMinimumGpa(2.0, 3.0, true)).toBe(true);
  // A known null is "no usable average", which does fail the filter.
  expect(keepForMinimumGpa(null, 3.0, false)).toBe(false);
  expect(keepForMinimumGpa(3.5, 3.0, false)).toBe(true);
  expect(keepForMinimumGpa(2.5, 3.0, false)).toBe(false);
});
