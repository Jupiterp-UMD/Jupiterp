<!-- This file is part of Jupiterp. See LICENSE at the repository root. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import ReviewBreakdown from './ReviewBreakdown.svelte';
  import SearchableSelect from '../professor/SearchableSelect.svelte';
  import { client } from '../../lib/client';
  import {
    AdminAccessError,
    REVIEW_STATUSES,
    STATUS_LABELS,
    dateBounds,
    departmentOf,
    filterReviews,
    loadReviewDashboard,
    reviewsInPeriod,
    summarizeReviews,
    weeklyReviewGrowth,
    type AdminReview,
    type Department,
  } from '../../lib/admin/ReviewStats';

  let { adminKey, onUnauthorized }: { adminKey: string; onUnauthorized: (message: string) => void } = $props();
  let reviews = $state<AdminReview[]>([]);
  let departments = $state<Department[]>([]);
  let loading = $state(true);
  let error = $state('');
  let warning = $state('');
  let capped = $state<string[]>([]);
  let updated = $state<Date | null>(null);
  let period = $state('all');
  let from = $state('');
  let to = $state('');
  let query = $state('');
  let department = $state('');
  let status = $state('');
  let rating = $state('');
  let sort = $state('newest');
  let departmentSort = $state('most');
  let page = $state(1);
  let expanded = $state<string | null>(null);
  let controller: AbortController | undefined;
  let pageSize = $state('10');
  let coverageThreshold = $state('5');
  let activePoint = $state<number | null>(null);
  const size = $derived(Number(pageSize));
  const bounds = $derived(dateBounds(period, updated ?? new Date(), from, to));
  const invalid = $derived(period === 'custom' && !!from && !!to && from > to);
  const scoped = $derived(invalid ? [] : reviewsInPeriod(reviews, bounds));
  const stats = $derived(summarizeReviews(scoped, departments));
  const weeks = $derived(weeklyReviewGrowth(invalid ? [] : reviews, bounds, updated ?? new Date()));
  const cumulative = $derived.by(() => {
    if (!weeks.length) return [];
    const start = Math.max(weeks[0].start.getTime(), bounds.from);
    let total = reviews.filter(
      (review) => review.status === 'approved' && Date.parse(review.submitted_at) < start
    ).length;
    const points = [{ date: new Date(start), total }];
    for (const week of weeks) {
      total += week.published;
      points.push({
        date: new Date(Math.min(week.end.getTime() - 1, bounds.until - 1, (updated ?? new Date()).getTime())),
        total,
      });
    }
    return points;
  });
  const chartMaximum = $derived(Math.max(1, ...cumulative.map((point) => point.total)));
  const linePoints = $derived(
    cumulative.map((point, index) => ({
      ...point,
      x: 60 + (index / Math.max(1, cumulative.length - 1)) * 790,
      y: 210 - (point.total / chartMaximum) * 175,
    }))
  );
  const hoveredPoint = $derived(activePoint === null ? null : (linePoints[activePoint] ?? null));
  const linePath = $derived(
    linePoints.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ')
  );
  const lowCoverage = $derived(
    [...stats.departments]
      .filter((row) => row.name !== 'Unspecified' && row.count < Number(coverageThreshold))
      .sort((a, b) => a.count - b.count || a.name.localeCompare(b.name))
  );
  const filtered = $derived(filterReviews(scoped, { query, department, status, rating, sort }));
  const pages = $derived(Math.max(1, Math.ceil(filtered.length / size)));
  const visible = $derived(filtered.slice((page - 1) * size, page * size));
  const codes = $derived([...new Set([...departments.map((d) => d.code), ...reviews.map(departmentOf)])].sort());
  const rankedDepartments = $derived(
    [...stats.departments].sort(
      (a, b) => (departmentSort === 'least' ? a.count - b.count : b.count - a.count) || a.name.localeCompare(b.name)
    )
  );
  $effect(() => {
    void pageSize;
    activePoint = null;
    void query;
    void department;
    void status;
    void rating;
    void sort;
    void period;
    void from;
    void to;
    page = 1;
    expanded = null;
  });
  onMount(() => {
    void refresh();
    return () => controller?.abort();
  });

  async function refresh() {
    controller?.abort();
    controller = new AbortController();
    const signal = controller.signal;
    loading = true;
    error = '';
    warning = '';
    try {
      const data = await loadReviewDashboard(client.dbUrl, adminKey.trim(), signal);
      if (signal.aborted) return;
      reviews = data.reviews;
      capped = data.capped;
      updated = new Date();
      try {
        const response = await fetch(`${client.dbUrl}/v1/deptList`, { signal });
        if (!response.ok) throw new Error();
        const data: { dept_code: string; name: string }[] = await response.json();
        departments = data.map((d) => ({ code: d.dept_code, name: d.name }));
      } catch {
        if (!signal.aborted) warning = 'Department catalog unavailable. Departments with no reviews may be missing.';
      }
    } catch (e) {
      if (signal.aborted) return;
      if (e instanceof AdminAccessError) onUnauthorized(e.message);
      else error = e instanceof Error ? e.message : 'Could not load reviews.';
    } finally {
      if (!signal.aborted) loading = false;
    }
  }
  function clearFilters() {
    query = '';
    department = '';
    status = '';
    rating = '';
    sort = 'newest';
  }
  function formatDate(value: string) {
    return new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }
</script>

<div class="mx-auto w-full max-w-6xl space-y-6 px-4 pb-12 sm:px-6">
  <header class="flex flex-wrap items-end justify-between gap-4">
    <div>
      <p class="text-orange text-sm font-bold">Website overview</p>
      <h2 class="mt-1 text-3xl font-bold">Review statistics</h2>
      <p class="text-text-secondary mt-2 text-sm">Jupiterp reviews only.</p>
    </div>
    <div class="flex items-center gap-3">
      <span class="text-text-secondary text-xs">{updated ? `Updated ${updated.toLocaleTimeString()}` : ''}</span><button
        class="secondary"
        onclick={refresh}
        disabled={loading}
      >
        {loading ? 'Loading…' : 'Refresh'}
      </button>
    </div>
  </header>
  <section class="panel flex flex-wrap items-end gap-4" aria-label="Statistics date range">
    <div class="field">
      <label for="admin-period">Date range</label><SearchableSelect
        id="admin-period"
        label="Date range"
        options={[
          { value: 'all', label: 'All time' },
          { value: '1', label: 'Today' },
          { value: '7', label: 'Last 7 days' },
          { value: '30', label: 'Last 30 days' },
          { value: 'custom', label: 'Custom dates' },
        ]}
        bind:selected={() => period, (value) => (period = value ?? 'all')}
        widthClass="w-full min-w-40"
        compact
      />
    </div>
    {#if period === 'custom'}<label>From<input type="date" bind:value={from} /></label><label>
        Through<input type="date" bind:value={to} />
      </label>{/if}
    <p class="text-text-secondary text-sm">Applies to all statistics and reviews below.</p>
    {#if invalid}<p role="alert">The end date must be after the start date.</p>{/if}
  </section>
  {#if error}<div class="panel" role="alert">
      {error}
      {updated ? 'Previously loaded data is still shown.' : ''}
    </div>{/if}
  {#if capped.length}<div class="panel" role="status">
      Partial data: {capped.join(', ')} reached the API limit. Counts below describe loaded reviews and may be lower than
      the site totals.
    </div>{/if}
  {#if warning}<p class="text-text-secondary text-sm" role="status">{warning}</p>{/if}
  {#if loading && !updated}<div class="panel" role="status">Loading review statistics…</div>{/if}
  {#if updated}
    <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {#each [{ name: 'Published reviews', count: stats.published }, { name: 'Submissions', count: stats.submitted }, { name: 'Pending review', count: stats.pending }, { name: 'Escalated', count: stats.escalated }] as card (card.name)}
        <section class="panel">
          <p class="text-text-secondary text-sm">{card.name}</p>
          <p class="mt-3 text-4xl font-bold">{card.count.toLocaleString()}</p>
        </section>
      {/each}
    </div>
    <section class="panel grid grid-cols-2 gap-6 sm:grid-cols-4">
      {#each [{ name: 'Average published rating', value: stats.average === null ? '—' : `${stats.average.toFixed(2)} / 5` }, { name: 'Professors reviewed', value: stats.professors.length }, { name: 'Courses reviewed', value: stats.courses.length }, { name: 'Departments without reviews', value: warning || capped.length ? '—' : stats.zeroDepartments }] as item (item.name)}
        <div>
          <p class="text-xl font-bold">{item.value}</p>
          <p class="text-text-secondary mt-1 text-xs">{item.name}</p>
        </div>
      {/each}
    </section>
    <section class="panel">
      <h3>Total reviews over time</h3>
      <p class="text-text-secondary mb-5 mt-2 text-sm">
        Cumulative published reviews, grouped by submission date. Earlier reviews stay included when you change the date
        range. Hover over a point for its total.
      </p>
      {#if linePoints.length}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex (Keyboard users need to scroll the chart.) -->
        <div class="overflow-x-auto" role="region" aria-label="Cumulative review chart" tabindex="0">
          <svg
            viewBox="0 0 900 260"
            class="w-full min-w-[600px]"
            role="group"
            aria-label={`Total published reviews over time, ending at ${linePoints[linePoints.length - 1].total} reviews`}
          >
            {#each [0, 0.25, 0.5, 0.75, 1] as fraction (fraction)}
              <line
                x1="60"
                x2="850"
                y1={210 - fraction * 175}
                y2={210 - fraction * 175}
                stroke="var(--color-outline)"
                stroke-opacity="0.4"
              />
              <text x="49" y={214 - fraction * 175} text-anchor="end" fill="var(--color-text-secondary)" font-size="12">
                {Math.round(chartMaximum * fraction)}
              </text>
            {/each}
            <path d={`${linePath} L 850 210 L 60 210 Z`} fill="var(--color-orange)" fill-opacity="0.08" />
            <path d={linePath} fill="none" stroke="var(--color-orange)" stroke-width="3" stroke-linejoin="round" />
            {#each linePoints as point, index (index)}
              <circle
                cx={point.x}
                cy={point.y}
                r={activePoint === index ? 6 : 4}
                fill="var(--color-orange)"
                stroke="var(--color-bg-primary)"
                stroke-width="2"
              />
              <foreignObject x={point.x - 14} y={point.y - 14} width="28" height="28">
                <button
                  type="button"
                  class="chart-point"
                  aria-label={`${formatDate(point.date.toISOString())}: ${point.total} published reviews`}
                  onpointerenter={() => (activePoint = index)}
                  onpointerleave={() => (activePoint = null)}
                  onfocus={() => (activePoint = index)}
                  onblur={() => (activePoint = null)}
                  onclick={() => (activePoint = index)}
                  onkeydown={(event) => {
                    if (event.key === 'Escape') activePoint = null;
                  }}
                ></button>
              </foreignObject>
              {#if index === 0 || index === linePoints.length - 1 || index % Math.max(1, Math.ceil(linePoints.length / 6)) === 0}
                <text x={point.x} y="240" text-anchor="middle" fill="var(--color-text-secondary)" font-size="11">
                  {point.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: '2-digit' })}
                </text>
              {/if}
            {/each}
            {#if hoveredPoint}
              <g
                role="tooltip"
                pointer-events="none"
                transform={`translate(${Math.max(62, Math.min(hoveredPoint.x - 105, 640))}, ${hoveredPoint.y < 90 ? hoveredPoint.y + 19 : hoveredPoint.y - 70})`}
              >
                <rect width="210" height="57" rx="8" fill="var(--color-bg-primary)" stroke="var(--color-outline)" />
                <text x="12" y="22" fill="var(--color-text-secondary)" font-size="12">
                  {formatDate(hoveredPoint.date.toISOString())}
                </text>
                <text x="12" y="43" fill="var(--color-text-primary)" font-size="14" font-weight="700">
                  {hoveredPoint.total.toLocaleString()} published reviews
                </text>
              </g>
            {/if}
          </svg>
        </div>
      {:else}<p class="text-text-secondary text-sm">No dates in this period.</p>{/if}
    </section>
    <div class="grid gap-6 lg:grid-cols-2">
      <section class="panel">
        <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3>Departments with little coverage</h3>
          <SearchableSelect
            id="admin-coverage"
            label="Low coverage threshold"
            options={[1, 5, 10, 20].map((count) => ({
              value: String(count),
              label: `Fewer than ${count} ${count === 1 ? 'review' : 'reviews'}`,
            }))}
            bind:selected={() => coverageThreshold, (value) => (coverageThreshold = value ?? '5')}
            widthClass="w-56"
            compact
          />
        </div>
        <p class="text-text-secondary mb-4 text-sm">
          Published reviews in the selected period. Counts are not adjusted for department size.
        </p>
        {#if warning || capped.length}<p class="text-text-secondary mb-4 text-sm">
            Coverage is incomplete; missing records can make departments appear underrepresented.
          </p>{/if}
        <p class="mb-3 font-semibold">
          {lowCoverage.length}
          {lowCoverage.length === 1 ? 'department' : 'departments'} below the threshold
        </p>
        <ul class="max-h-64 space-y-3 overflow-auto">
          {#each lowCoverage as row (row.name)}<li class="flex justify-between gap-4 text-sm">
              <span>
                {row.name}<span class="text-text-secondary ml-2">
                  {departments.find((department) => department.code === row.name)?.name ?? ''}
                </span>
              </span><span class="shrink-0 font-semibold">{row.count} {row.count === 1 ? 'review' : 'reviews'}</span>
            </li>{:else}<li class="text-text-secondary text-sm">No departments below this threshold.</li>{/each}
        </ul>
      </section>
      <section class="panel">
        <h3>Email verification</h3>
        <p class="text-text-secondary mt-2 text-sm">Submissions in the selected period, excluding withdrawn reviews.</p>
        <div class="mt-6 grid grid-cols-2 gap-4">
          <div>
            <p class="text-3xl font-bold">{stats.activeSubmissions.toLocaleString()}</p>
            <p class="text-text-secondary mt-1 text-sm">Total submissions</p>
          </div>
          <div>
            <p class="text-3xl font-bold">{stats.emailVerified.toLocaleString()}</p>
            <p class="text-text-secondary mt-1 text-sm">Email verified</p>
          </div>
        </div>
        <div class="border-outline mt-6 border-t pt-4">
          <p class="text-orange text-3xl font-bold">
            {stats.verificationRate === null ? '—' : `${stats.verificationRate.toFixed(1)}%`}
          </p>
          <p class="text-text-secondary mt-1 text-sm">Email verification rate</p>
        </div>
      </section>
    </div>
    <div class="grid gap-6 lg:grid-cols-2">
      <section class="panel">
        <h3>Most reviewed professors</h3>
        <p class="text-text-secondary mb-5 text-xs">Published reviews in the selected period</p>
        <ReviewBreakdown rows={stats.professors} label="Professor reviews" limit={10} />
      </section>
      <section class="panel">
        <h3>Most reviewed courses</h3>
        <p class="text-text-secondary mb-5 text-xs">Published reviews in the selected period</p>
        <ReviewBreakdown rows={stats.courses} label="Course reviews" limit={10} />
      </section>
      <section class="panel">
        <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h3>Reviews by department</h3>
          <label class="sr-only" for="admin-departmentSort">Department order</label><SearchableSelect
            id="admin-departmentSort"
            label="Department order"
            options={[
              { value: 'most', label: 'Most reviews' },
              { value: 'least', label: 'Fewest reviews' },
            ]}
            bind:selected={() => departmentSort, (value) => (departmentSort = value ?? 'most')}
            widthClass="w-full min-w-40"
            compact
          />
        </div>
        <ReviewBreakdown rows={rankedDepartments} label="Department reviews" />
      </section>
      <section class="panel">
        <h3 class="mb-5">Published ratings</h3>
        <ReviewBreakdown rows={stats.ratings} label="Published ratings" />
        <h3 class="mb-3 mt-7">Moderation status</h3>
        <div class="flex flex-wrap gap-2">
          {#each stats.byStatus as item (item.status)}<span class="chip">
              {STATUS_LABELS[item.status]} · {item.count}
            </span>{/each}
        </div>
      </section>
    </div>
    <section class="panel">
      <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h3>Recent reviews</h3>
        <button class="secondary" onclick={clearFilters}>Clear review filters</button>
      </div>
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label>Search reviews<input placeholder="Professor, course or text" bind:value={query} /></label>
        <div class="field">
          <label for="admin-department">Department</label><SearchableSelect
            id="admin-department"
            label="Department"
            options={[{ value: '', label: 'All departments' }, ...codes.map((code) => ({ value: code, label: code }))]}
            bind:selected={() => department, (value) => (department = value ?? '')}
            widthClass="w-full min-w-40"
            compact
          />
        </div>
        <div class="field">
          <label for="admin-status">Status</label><SearchableSelect
            id="admin-status"
            label="Status"
            options={[
              { value: '', label: 'All statuses' },
              ...REVIEW_STATUSES.map((value) => ({ value, label: STATUS_LABELS[value] })),
            ]}
            bind:selected={() => status, (value) => (status = value ?? '')}
            widthClass="w-full min-w-40"
            compact
          />
        </div>
        <div class="field">
          <label for="admin-rating">Rating</label><SearchableSelect
            id="admin-rating"
            label="Rating"
            options={[
              { value: '', label: 'Any rating' },
              ...[5, 4, 3, 2, 1].map((value) => ({
                value: String(value),
                label: value === 5 ? '5 stars' : `${value}–${value + 0.5} stars`,
              })),
            ]}
            bind:selected={() => rating, (value) => (rating = value ?? '')}
            widthClass="w-full min-w-40"
            compact
          />
        </div>
        <div class="field">
          <label for="admin-sort">Sort</label><SearchableSelect
            id="admin-sort"
            label="Sort"
            options={[
              { value: 'newest', label: 'Newest' },
              { value: 'oldest', label: 'Oldest' },
              { value: 'highest', label: 'Highest rating' },
              { value: 'lowest', label: 'Lowest rating' },
            ]}
            bind:selected={() => sort, (value) => (sort = value ?? 'newest')}
            widthClass="w-full min-w-40"
            compact
          />
        </div>
      </div>
      <p class="text-text-secondary my-4 text-sm">{filtered.length} matching reviews</p>
      <div class="overflow-x-auto">
        <table class="w-full min-w-[680px] text-left text-sm">
          <thead>
            <tr>
              <th>Review / professor</th><th>Course</th><th>Rating</th><th>Status</th><th>Submitted</th><th>
                <span class="sr-only">Details</span>
              </th>
            </tr>
          </thead><tbody>
            {#each visible as review (review.id)}<tr class="border-outline border-t">
                <td>
                  <p class="font-bold">{review.title || 'Untitled review'}</p>
                  <p class="text-text-secondary mt-1">{review.instructor || 'Unknown professor'}</p>
                </td><td>{review.course_code || '—'}</td><td>{review.rating} ★</td><td>
                  <span class="chip" class:published={review.status === 'approved'}>
                    {STATUS_LABELS[review.status]}
                  </span>
                </td><td>{formatDate(review.submitted_at)}</td><td>
                  <button
                    class="text-orange font-bold"
                    aria-label={`Read review ${review.title || review.id}`}
                    aria-expanded={expanded === review.id}
                    onclick={() => (expanded = expanded === review.id ? null : review.id)}
                  >
                    {expanded === review.id ? 'Close' : 'Read'}
                  </button>
                </td>
              </tr>
              {#if expanded === review.id}<tr>
                  <td colspan="6" class="bg-bg-secondary">
                    <p class="whitespace-pre-wrap leading-relaxed">{review.body || 'No review text.'}</p>
                    <p class="text-text-secondary mt-3 text-xs">
                      Reported grade: {review.expected_grade || 'Not provided'}
                    </p>
                  </td>
                </tr>{/if}
            {/each}
          </tbody>
        </table>
      </div>
      {#if !filtered.length}<p class="text-text-secondary py-8 text-center">No reviews match these filters.</p>{/if}
      <div class="mt-5 flex flex-wrap items-center justify-between gap-4">
        <div class="field">
          <label for="admin-page-size">Reviews per page</label>
          <SearchableSelect
            id="admin-page-size"
            label="Reviews per page"
            options={[10, 25, 50, 100].map((value) => ({ value: String(value), label: String(value) }))}
            bind:selected={() => pageSize, (value) => (pageSize = value ?? '10')}
            widthClass="w-24"
            compact
          />
        </div>
        <div class="flex flex-wrap items-center gap-3">
          <button
            class="secondary"
            disabled={page <= 1}
            onclick={() => {
              page--;
              expanded = null;
            }}
          >
            Previous
          </button><span class="text-sm">Page {page} of {pages}</span><button
            class="secondary"
            disabled={page >= pages}
            onclick={() => {
              page++;
              expanded = null;
            }}
          >
            Next
          </button>
        </div>
      </div>
    </section>
  {/if}
</div>

<style>
  .chart-point {
    display: block;
    width: 28px;
    height: 28px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
  }
  .chart-point:focus-visible {
    outline: 2px solid var(--color-orange);
    outline-offset: -3px;
  }

  .panel {
    border: 1px solid var(--color-outline);
    border-radius: 1.5rem;
    padding: 1.5rem;
    background: var(--color-bg-primary);
  }
  h3 {
    font-size: 1.1rem;
    font-weight: 700;
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    min-width: 0;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    font-size: 0.8rem;
    font-weight: 600;
    min-width: 0;
  }
  input {
    min-width: 0;
    max-width: 100%;
    border: 1px solid var(--color-outline);
    border-radius: 0.75rem;
    padding: 0.65rem 0.75rem;
    background: var(--color-bg-primary);
    color: var(--color-text-primary);
    font-size: 0.875rem;
  }
  .secondary {
    border: 1px solid var(--color-outline);
    border-radius: 0.75rem;
    padding: 0.6rem 0.9rem;
    font-size: 0.875rem;
    font-weight: 600;
  }
  button {
    cursor: pointer;
  }
  button:disabled {
    opacity: 0.5;
    cursor: default;
  }
  th,
  td {
    padding: 0.9rem 0.6rem;
    vertical-align: top;
  }
  th:first-child,
  td:first-child {
    padding-left: 0;
  }
  .chip {
    display: inline-block;
    border-radius: 999px;
    padding: 0.25rem 0.6rem;
    background: var(--color-bg-secondary);
    font-size: 0.75rem;
    white-space: nowrap;
  }
  .published {
    color: var(--color-orange);
  }
</style>
