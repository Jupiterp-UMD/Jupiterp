/**
 * This file is part of Jupiterp. For terms of use, please see the file
 * called LICENSE at the top level of the Jupiterp source tree (online at
 * https://github.com/atcupps/Jupiterp/LICENSE).
 *
 *
 * @fileoverview Which courses the review picker offers beyond grade history.
 *
 * It used to read `/v1/sections`, which the scrape fills with the term being
 * registered for. From October that is the coming spring, so a professor
 * teaching only this fall -- and new, so with no grade history -- had an empty
 * picker and could not be reviewed at all.
 */

import { describe, expect, jest, test } from '@jest/globals';

jest.mock('../client', () => ({ client: { dbUrl: 'https://api.example' } }));

import { recentCourseCodesFor } from './JupiterpApi';

type Route = { status: number; body: unknown };

function fakeFetch(routes: Record<string, Route>) {
  const urls: string[] = [];
  const fetchFn = (async (input: string | URL | Request) => {
    const url = String(input);
    urls.push(url);
    const path = new URL(url).pathname;
    const route = routes[path] ?? { status: 404, body: '404 page not found' };
    // The same shape the other API tests fake: jsdom has no `Response`.
    return {
      ok: route.status < 300,
      status: route.status,
      headers: { get: () => null },
      json: async () => route.body,
      text: async () => (typeof route.body === 'string' ? route.body : JSON.stringify(route.body)),
    } as unknown as Response;
  }) as typeof fetch;
  return { fetchFn, urls };
}

describe('recentCourseCodesFor', () => {
  test('reads the recent-courses endpoint, deduplicated, newest term first', async () => {
    const { fetchFn, urls } = fakeFetch({
      '/v1/instructors/courses': {
        status: 200,
        body: [
          { course_code: 'BSCI160', term: 202608 },
          { course_code: 'BSCI105', term: 202601 },
          { course_code: 'BSCI160', term: 202601 },
        ],
      },
    });

    // BSCI160 first: it is the newest term's, and the panel's comparison
    // default is the first code. Sorting here made it BSCI105.
    expect(await recentCourseCodesFor('john-pepper', fetchFn)).toEqual(['BSCI160', 'BSCI105']);
    expect(urls).toEqual(['https://api.example/v1/instructors/courses?instructorSlug=john-pepper']);
  });

  test('falls back to sections on a 404, and says so', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { fetchFn, urls } = fakeFetch({
      '/v1/sections': { status: 200, body: [{ course_code: 'CMSC132' }, { course_code: 'CMSC131' }] },
    });

    expect(await recentCourseCodesFor('shane-walsh', fetchFn)).toEqual(['CMSC131', 'CMSC132']);
    expect(urls[1]).toBe('https://api.example/v1/sections?instructorSlug=shane-walsh&limit=500');
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  test('does not hide any other failure behind the fallback', async () => {
    const { fetchFn, urls } = fakeFetch({
      // What the API sends for any upstream failure: it never forwards database text.
      '/v1/instructors/courses': { status: 500, body: { error: 'Internal server error.' } },
      '/v1/sections': { status: 200, body: [{ course_code: 'CMSC132' }] },
    });

    await expect(recentCourseCodesFor('shane-walsh', fetchFn)).rejects.toThrow('500');
    expect(urls).toHaveLength(1);
  });
});
