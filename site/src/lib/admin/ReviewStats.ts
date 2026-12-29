/**
 * This file is part of Jupiterp. See LICENSE at the repository root.
 * Read-only admin review statistics. Dates refer to submission, not approval.
 */
export const REVIEW_STATUSES = ['approved', 'pending', 'escalated', 'rejected', 'unverified', 'withdrawn'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];
export const STATUS_LABELS: Record<ReviewStatus, string> = {
  approved: 'Published',
  pending: 'Pending',
  escalated: 'Escalated',
  rejected: 'Rejected',
  unverified: 'Unverified',
  withdrawn: 'Withdrawn',
};
export interface AdminReview {
  id: string;
  instructor: string;
  course_code: string | null;
  term: number | null;
  rating: number;
  expected_grade: string | null;
  title: string | null;
  body: string | null;
  status: ReviewStatus;
  submitted_at: string;
  verified_at?: string | null;
}
export interface Department {
  code: string;
  name: string;
}
export interface RankedCount {
  name: string;
  count: number;
}
export interface ReviewFilters {
  query: string;
  department: string;
  status: string;
  rating: string;
  sort: string;
}
export interface DateBounds {
  from: number;
  until: number;
}
export class AdminAccessError extends Error {}
const PAGE_LIMIT = 1000;

export async function loadReviewDashboard(base: string, key: string, signal?: AbortSignal, fetchFn = fetch) {
  const results = await Promise.all(
    REVIEW_STATUSES.map(async (status) => {
      const response = await fetchFn(`${base}/v1/admin/reviews?status=${status}&limit=${PAGE_LIMIT}`, {
        headers: { Authorization: `Bearer ${key}` },
        cache: 'no-store',
        signal,
      });
      if (response.status === 401 || response.status === 403)
        throw new AdminAccessError('Access expired. Please enter your moderator key again.');
      if (!response.ok) throw new Error('Could not load review statistics. Please try again.');
      const payload = await response.json();
      if (!Array.isArray(payload.reviews)) throw new Error('The review service returned an unexpected response.');
      const reviews = payload.reviews as AdminReview[];
      return { reviews, capped: reviews.length >= PAGE_LIMIT ? status : null };
    })
  );
  // The moderation API has a limit but no offset. Never silently label a
  // truncated response as a complete site total.
  return {
    reviews: [...new Map(results.flatMap((result) => result.reviews).map((review) => [review.id, review])).values()],
    capped: results.flatMap((result) => (result.capped === null ? [] : [result.capped])),
  };
}

export function departmentOf(review: AdminReview): string {
  return review.course_code?.match(/^[A-Z]{4}/)?.[0] ?? 'Unspecified';
}

/** Local calendar days, including both dates selected by the admin. */
export function dateBounds(period: string, now: Date, from = '', to = ''): DateBounds {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (period === 'all') return { from: -Infinity, until: Infinity };
  if (period === 'custom') {
    const parse = (date: string) => {
      const [year, month, day] = date.split('-').map(Number);
      return new Date(year, month - 1, day);
    };
    const end = to ? parse(to) : null;
    if (end) end.setDate(end.getDate() + 1);
    return { from: from ? parse(from).getTime() : -Infinity, until: end?.getTime() ?? Infinity };
  }
  const start = new Date(today);
  start.setDate(start.getDate() - (Number(period) - 1));
  return { from: start.getTime(), until: tomorrow.getTime() };
}

export function reviewsInPeriod(reviews: AdminReview[], bounds: DateBounds): AdminReview[] {
  return reviews.filter((review) => {
    const date = Date.parse(review.submitted_at);
    return date >= bounds.from && date < bounds.until;
  });
}

export function filterReviews(reviews: AdminReview[], filters: ReviewFilters): AdminReview[] {
  const query = filters.query.trim().toLowerCase();
  const found = reviews.filter(
    (review) =>
      (!query ||
        [review.instructor, review.course_code, review.title, review.body].some((value) =>
          value?.toLowerCase().includes(query)
        )) &&
      (!filters.department || departmentOf(review) === filters.department) &&
      (!filters.status || review.status === filters.status) &&
      (!filters.rating ||
        (review.rating >= Number(filters.rating) &&
          (Number(filters.rating) === 5 || review.rating < Number(filters.rating) + 1)))
  );
  return found.sort((a, b) => {
    const byDate = Date.parse(b.submitted_at) - Date.parse(a.submitted_at);
    if (filters.sort === 'oldest') return -byDate;
    if (filters.sort === 'highest') return b.rating - a.rating || byDate;
    if (filters.sort === 'lowest') return a.rating - b.rating || byDate;
    return byDate;
  });
}

function ranked(names: string[]): RankedCount[] {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function summarizeReviews(reviews: AdminReview[], departments: Department[]) {
  const activeSubmissions = reviews.filter((review) => review.status !== 'withdrawn');
  const emailVerified = activeSubmissions.filter((review) => !!review.verified_at).length;
  const published = reviews.filter((review) => review.status === 'approved');
  const professors = ranked(published.map((review) => review.instructor));
  const courses = ranked(published.flatMap((review) => (review.course_code ? [review.course_code] : [])));
  const counts = new Map(ranked(published.map(departmentOf)).map((row) => [row.name, row.count]));
  const codes = new Set([...departments.map((department) => department.code), ...counts.keys()]);
  const byDepartment = [...codes].map((code) => ({ name: code, count: counts.get(code) ?? 0 }));
  const byStatus = REVIEW_STATUSES.map((status) => ({
    status,
    count: reviews.filter((review) => review.status === status).length,
  }));
  const ratings = [5, 4, 3, 2, 1].map((rating) => ({
    name: rating === 5 ? '5 stars' : `${rating}–${rating + 0.5} stars`,
    count: published.filter((review) => Math.floor(review.rating) === rating).length,
  }));
  return {
    submitted: reviews.length,
    activeSubmissions: activeSubmissions.length,
    emailVerified,
    verificationRate: activeSubmissions.length ? (emailVerified / activeSubmissions.length) * 100 : null,
    published: published.length,
    pending: reviews.filter((review) => review.status === 'pending').length,
    escalated: reviews.filter((review) => review.status === 'escalated').length,
    average: published.length ? published.reduce((sum, review) => sum + review.rating, 0) / published.length : null,
    professors,
    courses,
    departments: byDepartment,
    ratings,
    byStatus,
    zeroDepartments: byDepartment.filter((row) => row.count === 0).length,
  };
}

/** At most 14 calendar buckets, with empty buckets retained. */
export function submissionTrend(reviews: AdminReview[], bounds: DateBounds, now: Date) {
  const timestamps = reviews.map((review) => Date.parse(review.submitted_at)).filter(Number.isFinite);
  const first = Number.isFinite(bounds.from)
    ? bounds.from
    : timestamps.length
      ? Math.min(...timestamps)
      : now.getTime();
  const last = Number.isFinite(bounds.until) ? Math.min(bounds.until - 1, now.getTime()) : now.getTime();
  if (last < first) return [];
  const days = Math.max(1, Math.ceil((last - first + 1) / 86400000));
  const bucketDays = Math.max(1, Math.ceil(days / 14));
  const rows: { start: Date; end: Date; label: string; count: number }[] = [];
  const cursor = new Date(first);
  cursor.setHours(0, 0, 0, 0);
  while (cursor.getTime() <= last) {
    const end = new Date(cursor);
    end.setDate(end.getDate() + bucketDays);
    rows.push({
      start: new Date(cursor),
      end: new Date(end),
      label: cursor.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      count: 0,
    });
    cursor.setDate(cursor.getDate() + bucketDays);
  }
  for (const review of reviews) {
    const timestamp = Date.parse(review.submitted_at);
    const row = rows.find((bucket) => timestamp >= bucket.start.getTime() && timestamp < bucket.end.getTime());
    if (row) row.count++;
  }
  return rows;
}

/** Monday-based local calendar weeks. Growth compares submission counts, not approval dates. */
export function weeklyReviewGrowth(reviews: AdminReview[], bounds: DateBounds, now: Date) {
  const scoped = reviewsInPeriod(reviews, bounds);
  const timestamps = scoped.map((review) => Date.parse(review.submitted_at)).filter(Number.isFinite);
  const first = Number.isFinite(bounds.from)
    ? bounds.from
    : timestamps.length
      ? Math.min(...timestamps)
      : now.getTime();
  const last = Math.min(now.getTime(), bounds.until - 1);
  if (last < first) return [];
  const start = new Date(first);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const rows: {
    start: Date;
    end: Date;
    submitted: number;
    published: number;
    partial: boolean;
    growth: number | null;
  }[] = [];
  while (start.getTime() <= last) {
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    rows.push({
      start: new Date(start),
      end,
      submitted: 0,
      published: 0,
      partial: start.getTime() < first || end.getTime() > last + 1,
      growth: null,
    });
    start.setDate(start.getDate() + 7);
  }
  for (const review of scoped) {
    const timestamp = Date.parse(review.submitted_at);
    const row = rows.find((week) => timestamp >= week.start.getTime() && timestamp < week.end.getTime());
    if (row) {
      row.submitted++;
      if (review.status === 'approved') row.published++;
    }
  }
  for (let index = 1; index < rows.length; index++) {
    const current = rows[index];
    const previous = rows[index - 1];
    if (!current.partial && !previous.partial && previous.submitted > 0)
      current.growth = ((current.submitted - previous.submitted) / previous.submitted) * 100;
  }
  return rows;
}
