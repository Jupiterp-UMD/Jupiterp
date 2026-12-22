<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).
Copyright (C) 2026 Andrew Cupps
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ArrowUpRightFromSquareOutline, GlobeOutline } from '#lib/icons';
  import { reportReview, reviewsFor, type ReviewSort } from '../../lib/api/JupiterpApi';
  import type { Review } from '../../lib/api/types';
  import { formatSemester } from '../../lib/course-planner/Grades';
  import { courseQuery } from '../../lib/professor/ProfessorData';
  import { resolve } from '$app/paths';
  import SearchableSelect from './SearchableSelect.svelte';
  import StarRating from './StarRating.svelte';

  interface Props {
    /** Null on a course page, where the list spans every professor. */
    instructorSlug: string | null;
    courseCode: string | null;
    /** Replaces "Reviews for CODE", where the page is already about the course. */
    heading?: string | null;
    /** Name the professor on each review and link to them, for a list that spans several. */
    showInstructor?: boolean;
    reviewsEl?: HTMLElement | null;
    id?: string;
    /** Shown beside the heading in place of the count, when there is no count. */
    planetterpUrl?: string | null;
    /** Opens the review form. The button is left out when this is null. */
    onWrite?: (() => void) | null;
    /** The review form, shown under the heading while it is open. */
    form?: Snippet;
    /** How many reviews match, for the parent to read. Null until loaded. */
    total?: number | null;
  }

  let {
    instructorSlug,
    courseCode,
    heading = null,
    showInstructor = false,
    reviewsEl = $bindable(null),
    id = 'reviews',
    planetterpUrl = null,
    onWrite = null,
    form,
    total = $bindable(null),
  }: Props = $props();

  const PAGE_SIZE = 10;
  const PREVIEW_LENGTH = 500;

  let reviews = $state<Review[]>([]);
  let status = $state<'loading' | 'loaded' | 'error'>('loading');
  let expandedIds = $state<Set<string>>(new Set());
  let reportingId = $state<string | null>(null);
  let reportReason = $state('');
  let reportedIds = $state<Set<string>>(new Set());

  // Sorted and filtered by the API, not here: only one page is ever loaded, so
  // sorting it in the browser would order ten reviews out of hundreds.
  let sort = $state<ReviewSort>('newest');
  let rating = $state<number | null>(null);

  const SORTS: { value: ReviewSort; label: string }[] = [
    { value: 'newest', label: 'Newest' },
    { value: 'oldest', label: 'Oldest' },
    { value: 'highest', label: 'Highest rated' },
    { value: 'lowest', label: 'Lowest rated' },
  ];

  const RATINGS: { value: string | null; label: string }[] = [
    { value: null, label: 'Any' },
    ...[5, 4, 3, 2, 1].map((stars) => ({ value: String(stars), label: `${stars} ${stars === 1 ? 'star' : 'stars'}` })),
  ];

  interface Query {
    slug: string | null;
    code: string | null;
    sort: ReviewSort;
    rating: number | null;
  }

  // What the reviews on screen were loaded for, so "Show more" continues that
  // list rather than whatever the controls say mid-change.
  let shown: Query | null = null;
  let requestId = 0;

  async function load(query: Query, append = false) {
    const id = ++requestId;
    try {
      const page = await reviewsFor(
        query.slug,
        {
          courseCode: query.code ?? undefined,
          // The default is left off so the request shares the API's cache
          // entry with every client that never sends a sort.
          sort: query.sort === 'newest' ? undefined : query.sort,
          rating: query.rating ?? undefined,
          // Imported PlanetTerp reviews are not shown; filtered by the API so
          // the total and "Show more" paging count only Jupiterp reviews.
          source: 'jupiterp',
          limit: PAGE_SIZE,
          offset: append ? reviews.length : 0,
        },
        fetch
      );
      if (id !== requestId) return;
      if (!append) expandedIds = new Set();
      reviews = append ? [...reviews, ...page.data] : page.data;
      total = page.total;
      shown = query;
      status = 'loaded';
    } catch (error) {
      if (id !== requestId) return;
      console.error('Loading reviews failed:', error);
      status = 'error';
    }
  }

  $effect(() => {
    // Building the query reads every input, which is what registers them: this
    // re-runs when the professor, the page's course picker, or a control here
    // changes. The reviews already shown stay up, dimmed, until the new ones
    // arrive, so changing the sort does not collapse the page under the reader.
    const query: Query = { slug: instructorSlug, code: courseCode, sort, rating };
    status = 'loading';
    void load(query);
  });

  function clearFilters() {
    rating = null;
  }

  let filtered = $derived(rating !== null);

  async function submitReport(id: string) {
    if (reportReason.trim() === '') {
      return;
    }
    await reportReview(id, reportReason.trim(), '');
    reportedIds = new Set([...reportedIds, id]);
    reportingId = null;
    reportReason = '';
  }

  function formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
  }

  let hasMore = $derived(total !== null && reviews.length < total);
</script>

{#snippet detailLine(code: string | null, details: string[])}
  {#if code !== null}
    <a href={resolve('/course/[code]', { code })} class="text-text-primary hover:text-orange hover:underline">
      {code}
    </a>{details.length > 0 ? ' · ' : ''}{/if}{details.join(' · ')}
{/snippet}

<section bind:this={reviewsEl} {id} aria-label="Student reviews" class="mt-8 flex scroll-mt-16 flex-col gap-3">
  <div class="flex flex-row flex-wrap items-center justify-between gap-x-4 gap-y-2">
    <div class="flex flex-row flex-wrap items-baseline gap-x-3">
      <h3 class="text-lg font-bold">{heading ?? `Reviews${courseCode === null ? '' : ` for ${courseCode}`}`}</h3>
      <!-- Always offered, not only when Jupiterp has none of its own: most
           professors have far more reviews there than here, and finding the
           same professor on PlanetTerp by hand is a search every time. -->
      {#if planetterpUrl !== null}
        <a
          href={planetterpUrl}
          target="_blank"
          rel="external noopener noreferrer"
          class="text-text-secondary hover:text-orange inline-flex flex-row items-center gap-1 whitespace-nowrap text-sm hover:underline"
        >
          View PlanetTerp reviews
          <span class="sr-only">(opens in a new tab)</span>
          <ArrowUpRightFromSquareOutline class="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      {/if}
    </div>
    <div class="flex flex-row items-center gap-3">
      {#if total !== null && (total > 0 || filtered)}
        <span class="text-text-secondary text-sm">{total} {filtered ? 'matching' : 'total'}</span>
      {/if}
      {#if onWrite !== null}
        <button
          type="button"
          class="bg-orange text-bg-primary rounded-lg px-3 py-1 text-sm font-bold"
          onclick={onWrite}
        >
          Write a review
        </button>
      {/if}
    </div>
  </div>

  {@render form?.()}

  <!-- Hidden for a professor with nothing to sort, but kept while a filter is
     what emptied the list, or there would be no way back. -->
  {#if filtered || (total !== null && total > 0)}
    <div class="flex flex-row flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <div class="flex flex-row items-center gap-1.5">
        <span class="text-text-secondary">Sort</span>
        <SearchableSelect
          id="{id}-sort"
          label="Sort reviews"
          options={SORTS}
          bind:selected={() => sort, (value) => (sort = (value ?? 'newest') as ReviewSort)}
          widthClass="w-40"
          compact
          searchable={false}
          accent={false}
        />
      </div>
      <div class="flex flex-row items-center gap-1.5">
        <span class="text-text-secondary">Rating</span>
        <SearchableSelect
          id="{id}-rating"
          label="Filter by rating"
          options={RATINGS}
          bind:selected={
            () => (rating === null ? null : String(rating)), (value) => (rating = value === null ? null : Number(value))
          }
          widthClass="w-28"
          compact
          searchable={false}
        />
      </div>
    </div>
  {/if}

  {#if status === 'error'}
    <p class="text-text-secondary text-sm">Reviews could not be loaded.</p>
  {:else if reviews.length === 0 && status === 'loading'}
    <p class="text-text-secondary text-sm">Loading reviews…</p>
  {:else if reviews.length === 0 && filtered}
    <p class="text-text-secondary text-sm">
      No reviews match these filters.
      <button class="text-orange font-bold underline" onclick={clearFilters}>Clear filters</button>
    </p>
  {:else if reviews.length === 0 && courseCode !== null}
    <p class="text-text-secondary text-sm">
      No reviews for {courseCode} yet{instructorSlug !== null && showInstructor ? ' with this professor' : ''}.
    </p>
  {:else if reviews.length === 0}
    <p class="text-text-secondary text-sm">
      No reviews yet. If you've taken a course with this professor, be the first to review them!
    </p>
  {:else}
    <ul
      class="divide-outline/40 flex flex-col divide-y transition-opacity"
      class:opacity-50={status === 'loading'}
      aria-busy={status === 'loading'}
    >
      {#each reviews as review (review.id)}
        {@const bodyCharacters = Array.from(review.body ?? '')}
        {@const isLong = bodyCharacters.length > PREVIEW_LENGTH}
        {@const expanded = expandedIds.has(review.id)}
        <!-- On a course's own page the code is the page itself, so it is left out. -->
        {@const code = showInstructor ? null : review.course_code}
        {@const details = [
          review.term ? formatSemester(review.term) : null,
          review.expected_grade
            ? `Got ${/^[AEFIOU]/.test(review.expected_grade) ? 'an' : 'a'} ${review.expected_grade.replace('-', '−')}`
            : null,
        ].filter((part) => part !== null)}
        <li class="flex flex-row py-5 first:pt-2">
          <div class="flex min-w-0 flex-1 flex-col gap-1">
            <div class="flex flex-row items-baseline justify-between gap-3">
              <!-- The rating leads the title: the number for precision, the
                   stars for a glance. -->
              <span class="flex min-w-0 flex-row flex-wrap items-baseline gap-x-2.5">
                <span class="flex flex-row items-baseline gap-1.5">
                  <span class="text-orange text-lg font-bold">{review.rating.toFixed(1)}</span>
                  <span class="sr-only">out of 5</span>
                  <StarRating value={review.rating} size="text-base" />
                </span>
                {#if review.title}
                  <span class="text-lg font-bold">{review.title}</span>
                {:else}
                  <span class="text-text-secondary">{@render detailLine(code, details)}</span>
                {/if}
              </span>
              <span class="text-text-secondary flex shrink-0 flex-row items-center gap-1.5 text-sm">
                {#if review.source === 'planetterp'}
                  <!-- Focusable so a tap opens the label on touch screens, which
                     have no hover. -->
                  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
                  <span class="group relative inline-flex outline-none" tabindex="0">
                    <GlobeOutline class="h-4 w-4 text-[#007bff] dark:text-[#52d4ff]" aria-hidden="true" />
                    <span
                      class="bg-bg-secondary border-outline text-text-primary pointer-coarse:group-focus:opacity-100 pointer-events-none absolute bottom-full right-0 mb-1 whitespace-nowrap rounded-md border px-2 py-1 text-xs opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                    >
                      From PlanetTerp
                    </span>
                  </span>
                {/if}
                {formatDate(review.submitted_at)}
              </span>
            </div>
            {#if showInstructor}
              <span class="text-text-secondary">
                <a
                  href="{resolve('/professor/[slug]', { slug: review.instructor_slug })}{courseQuery(
                    review.course_code
                  )}"
                  class="text-text-primary hover:text-orange hover:underline"
                >
                  {review.instructor_name ?? review.instructor_slug}
                </a>{#if review.title && details.length > 0}{` · ${details.join(' · ')}`}{/if}
              </span>
            {:else if review.title && (code !== null || details.length > 0)}
              <span class="text-text-secondary">{@render detailLine(code, details)}</span>
            {/if}

            {#if review.body}
              <p
                id={`${id}-body-${review.id}`}
                class="text-text-primary/90 mt-3 whitespace-pre-wrap break-words leading-7"
              >
                {isLong && !expanded ? `${bodyCharacters.slice(0, PREVIEW_LENGTH).join('')}…` : review.body}
              </p>
              {#if isLong}
                <button
                  type="button"
                  class="text-orange mt-2 self-end text-sm font-semibold hover:underline"
                  aria-expanded={expanded}
                  aria-controls={`${id}-body-${review.id}`}
                  onclick={() => {
                    const next = new Set(expandedIds);
                    if (expanded) next.delete(review.id);
                    else next.add(review.id);
                    expandedIds = next;
                  }}
                >
                  {expanded ? 'Show less' : 'Show more'}
                </button>
              {/if}
            {/if}

            <!-- Reporting is the entirety of a professor's recourse, so it is a
               visible control on every review rather than a buried link. -->
            {#if review.source === 'planetterp'}
              <!-- Imported, not submitted here: the report flow cannot reach it. -->
            {:else if reportedIds.has(review.id)}
              <p class="text-text-secondary mt-2 self-end text-sm">Reported. A moderator will look at it.</p>
            {:else if reportingId === review.id}
              <div class="flex flex-col gap-2 pt-3">
                <label class="flex flex-col gap-1">
                  <span class="text-sm font-bold">Which part of the policy does this breach?</span>
                  <input
                    bind:value={reportReason}
                    class="border-outline bg-bg-primary rounded-md border px-2 py-1 text-sm"
                  />
                </label>
                <div class="flex flex-row gap-2">
                  <button
                    class="border-orange text-orange rounded-md border px-2 py-1 text-sm font-bold"
                    onclick={() => submitReport(review.id)}
                  >
                    Send report
                  </button>
                  <button
                    class="text-text-secondary px-2 py-1 text-sm"
                    onclick={() => {
                      reportingId = null;
                      reportReason = '';
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            {:else}
              <button
                class="text-text-secondary hover:text-text-primary mt-2 self-end text-sm underline"
                onclick={() => (reportingId = review.id)}
              >
                Report this review
              </button>
            {/if}
          </div>
        </li>
      {/each}
    </ul>

    {#if hasMore}
      <!-- Disabled mid-change: appending would supersede the new list's request
         and extend the old one under the new controls. -->
      <button
        class="border-orange text-orange rounded-lg border px-3 py-2 text-sm font-bold disabled:opacity-50"
        disabled={status === 'loading'}
        onclick={() => shown && load(shown, true)}
      >
        Show more reviews
      </button>
    {/if}
  {/if}
</section>
