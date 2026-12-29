// This file is part of Jupiterp. See LICENSE at the repository root.
import { describe, expect, it } from 'vitest';
import {
  AdminAccessError,
  dateBounds,
  filterReviews,
  loadReviewDashboard,
  reviewsInPeriod,
  summarizeReviews,
  weeklyReviewGrowth,
  type AdminReview,
} from './ReviewStats';
const review = (changes: Partial<AdminReview> = {}): AdminReview => ({
  id: '1',
  instructor: 'Example Professor',
  course_code: 'CMSC131',
  term: 202608,
  rating: 4.5,
  expected_grade: 'A',
  title: 'Helpful lectures',
  body: 'Clear examples',
  status: 'approved',
  submitted_at: '2026-12-26T12:00:00Z',
  ...changes,
});
describe('admin review statistics', () => {
  it('counts all submissions but uses only published reviews in rankings and ratings', () => {
    const stats = summarizeReviews(
      [review(), review({ id: '2', status: 'pending', rating: 1 })],
      [
        { code: 'CMSC', name: 'Computer Science' },
        { code: 'MATH', name: 'Math' },
      ]
    );
    expect(stats.submitted).toBe(2);
    expect(stats.published).toBe(1);
    expect(stats.average).toBe(4.5);
    expect(stats.professors[0].count).toBe(1);
    expect(stats.zeroDepartments).toBe(1);
  });
  it('combines search, status, department and half-star rating filters', () => {
    const found = filterReviews(
      [review(), review({ id: '2', course_code: 'MATH141' }), review({ id: '3', rating: 3.5 })],
      { query: 'clear', department: 'CMSC', status: 'approved', rating: '4', sort: 'newest' }
    );
    expect(found.map((r) => r.id)).toEqual(['1']);
  });
  it('includes the whole final custom calendar day', () => {
    const bounds = dateBounds('custom', new Date(), '2026-12-26', '2026-12-26');
    const first = new Date(2026, 11, 26).toISOString();
    const last = new Date(2026, 11, 26, 23, 59, 59).toISOString();
    const next = new Date(2026, 11, 27).toISOString();
    expect(
      reviewsInPeriod(
        [
          review({ submitted_at: first }),
          review({ id: '2', submitted_at: last }),
          review({ id: '3', submitted_at: next }),
        ],
        bounds
      )
    ).toHaveLength(2);
  });
  it('flags capped API responses instead of claiming complete totals', async () => {
    const fakeFetch = (async (url: string) =>
      new Response(
        JSON.stringify({
          reviews: url.includes('status=approved')
            ? Array.from({ length: 1000 }, (_, i) => review({ id: String(i) }))
            : [],
        })
      )) as typeof fetch;
    const data = await loadReviewDashboard('https://example.test', 'fixture-key', undefined, fakeFetch);
    expect(data.capped).toEqual(['approved']);
    expect(data.reviews).toHaveLength(1000);
  });
  it('rejects expired authorization', async () => {
    const fakeFetch = (async () => new Response('', { status: 401 })) as typeof fetch;
    await expect(
      loadReviewDashboard('https://example.test', 'fixture-key', undefined, fakeFetch)
    ).rejects.toBeInstanceOf(AdminAccessError);
  });
});

it('groups Monday weeks, retains empty weeks and avoids growth for partial weeks', () => {
  const local = (day: number) => new Date(2026, 11, day, 12).toISOString();
  const rows = weeklyReviewGrowth(
    [
      review({ submitted_at: local(7) }),
      review({ id: '2', submitted_at: local(14) }),
      review({ id: '3', submitted_at: local(15), status: 'pending' }),
    ],
    dateBounds('custom', new Date(), '2026-12-07', '2026-12-28'),
    new Date(2026, 11, 29)
  );
  expect(rows.map((row) => row.submitted)).toEqual([1, 2, 0, 0]);
  expect(rows[1].published).toBe(1);
  expect(rows[1].growth).toBe(100);
  expect(rows[2].growth).toBe(-100);
  expect(rows[3].partial).toBe(true);
  expect(rows[3].growth).toBeNull();
});

it('excludes withdrawn submissions from both email verification counts and the percentage', () => {
  const stats = summarizeReviews(
    [
      review({ verified_at: '2026-12-26T13:00:00Z' }),
      review({ id: '2', status: 'unverified', verified_at: null }),
      review({ id: '3', status: 'withdrawn', verified_at: '2026-12-26T13:00:00Z' }),
      review({ id: '4', status: 'rejected', verified_at: '2026-12-26T13:00:00Z' }),
    ],
    []
  );
  expect(stats.activeSubmissions).toBe(3);
  expect(stats.emailVerified).toBe(2);
  expect(stats.verificationRate).toBeCloseTo(66.6667);
  expect(summarizeReviews([], []).verificationRate).toBeNull();
});
