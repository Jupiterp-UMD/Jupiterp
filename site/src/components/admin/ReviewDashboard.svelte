<!-- This file is part of Jupiterp. See LICENSE at the repository root. -->
<script lang="ts">
  import { onMount } from 'svelte';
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
    submissionTrend,
    summarizeReviews,
    type AdminReview,
    type Department,
    type RankedCount,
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
  const size = $derived(Number(pageSize));
  const bounds = $derived(dateBounds(period, updated ?? new Date(), from, to));
  const invalid = $derived(period === 'custom' && !!from && !!to && from > to);
  const scoped = $derived(invalid ? [] : reviewsInPeriod(reviews, bounds));
  const stats = $derived(summarizeReviews(scoped, departments));
  const trend = $derived(submissionTrend(scoped, bounds, updated ?? new Date()));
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
      <p class="text-text-secondary mt-2 text-sm">Jupiterp reviews only. Dates refer to submission, not publication.</p>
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
      <h3>Submissions over time</h3>
      {#if scoped.length}<div class="mt-6 flex h-44 items-end gap-2" aria-label="Submission counts by date">
          {#each trend as bucket (bucket.start.getTime())}<div
              class="flex h-full min-w-0 flex-1 flex-col justify-end text-center"
              title={`${bucket.label}: ${bucket.count} submissions`}
            >
              <span class="text-xs">{bucket.count}</span>
              <div
                class="bg-orange mt-1 min-h-px rounded-t-md"
                style:height={`${(bucket.count / Math.max(1, ...trend.map((b) => b.count))) * 115}px`}
              ></div>
              <span class="text-text-secondary mt-2 truncate text-[10px]">{bucket.label}</span>
            </div>{/each}
        </div>{:else}<p class="text-text-secondary mt-4">No submissions in this period.</p>{/if}
    </section>
    <div class="grid gap-6 lg:grid-cols-2">
      <section class="panel">
        <h3>Most reviewed professors</h3>
        <p class="text-text-secondary mb-5 text-xs">Published reviews in the selected period</p>
        {@render ranking(stats.professors.slice(0, 10))}
      </section>
      <section class="panel">
        <h3>Most reviewed courses</h3>
        <p class="text-text-secondary mb-5 text-xs">Published reviews in the selected period</p>
        {@render ranking(stats.courses.slice(0, 10))}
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
        <div class="max-h-80 overflow-y-auto pr-2">{@render ranking(rankedDepartments)}</div>
      </section>
      <section class="panel">
        <h3 class="mb-5">Published ratings</h3>
        {@render ranking(stats.ratings)}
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
  <section class="panel">
    <h3>Website usage</h3>
    <div class="mt-5 grid gap-6 sm:grid-cols-2">
      <div>
        <p class="font-bold">Saved schedules · Not tracked yet</p>
        <p class="text-text-secondary mt-2 text-sm">
          Schedules are stored in each visitor’s browser. There is no central count of users with saved schedules.
        </p>
      </div>
      <div>
        <p class="font-bold">Traffic and page usage · Not connected</p>
        <p class="text-text-secondary mt-2 text-sm">Analytics data is not connected to this dashboard.</p>
      </div>
    </div>
  </section>
</div>

{#snippet ranking(rows: RankedCount[])}
  {#if !rows.length}<p class="text-text-secondary text-sm">No published reviews in this period.</p>{:else}<ol
      class="space-y-4"
    >
      {#each rows as row (row.name)}<li>
          <div class="mb-1 flex justify-between gap-4 text-sm">
            <span>{row.name}</span><span class="font-bold">{row.count.toLocaleString()}</span>
          </div>
          <div class="bg-bg-secondary h-2 overflow-hidden rounded-full">
            <div
              class="bg-orange h-full rounded-full"
              style:width={`${(row.count / Math.max(1, ...rows.map((r) => r.count))) * 100}%`}
            ></div>
          </div>
        </li>{/each}
    </ol>{/if}
{/snippet}

<style>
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
