<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).
Copyright (C) 2026 Andrew Cupps

The whole course page. The counterpart of ProfessorPanel, and laid out the
same way on purpose: a header with the two headline numbers, a bar that scopes
the page, reviews and reading on the left, the grade charts pinned on the right.
Where the professor page scopes by course, this one scopes by professor.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { resolve } from '$app/paths';
  import { fade } from 'svelte/transition';
  import { ArrowUpRightFromSquareOutline } from '#lib/icons';
  import type { CourseData, CourseProfessor } from '../../lib/course/CourseData';
  import { formatCredits, testudoLink } from '../../lib/course-planner/Formatting';
  import { formatSemester, gpaOf, hasEnoughForGpa, MIN_GRADED_FOR_GPA } from '../../lib/course-planner/Grades';
  import { courseQuery, type ProfessorTerm } from '../../lib/professor/ProfessorData';
  import CourseMenu, { type CourseGroup, type CourseRow } from '../professor/CourseMenu.svelte';
  import GpaScale from '../professor/GpaScale.svelte';
  import GradeDistribution from '../professor/GradeDistribution.svelte';
  import GradeTrend from '../professor/GradeTrend.svelte';
  import ReviewForm from '../professor/ReviewForm.svelte';
  import ReviewList from '../professor/ReviewList.svelte';
  import SearchableSelect from '../professor/SearchableSelect.svelte';
  import StarRating from '../professor/StarRating.svelte';
  import { TERM_NAME } from '#lib/term';
  import CourseProfessors from './CourseProfessors.svelte';
  import { sectionsOfCourse, type CourseSections } from '../../lib/sections/CurrentSections';
  import CourseRatingInfo from './CourseRatingInfo.svelte';
  import {
    formatRange,
    professorTermsOfCourse,
    sumTerms,
    type ProfessorTerms,
    type TermRange,
  } from '../../lib/grades/TermRange';

  interface Props {
    data: CourseData;
    initialProfessor?: string | null;
    onProfessorChange?: (slug: string | null) => void;
  }

  let { data, initialProfessor = null, onProfessorChange }: Props = $props();

  let overall = $derived(data.overall);
  let professors = $derived(data.professors);

  /** A professor scopes the page when there is something of theirs to show. */
  function selectable(professor: CourseProfessor): boolean {
    return (
      (professor.distribution !== null && hasEnoughForGpa(professor.distribution)) || professor.courseReviewCount > 0
    );
  }

  let selectableSlugs = $derived(new Set(professors.filter(selectable).map((professor) => professor.slug)));
  let selectableCount = $derived(selectableSlugs.size);

  let selectedSlug = $state<string | null>(
    untrack(() =>
      initialProfessor !== null &&
      professors.some((professor) => professor.slug === initialProfessor && selectable(professor))
        ? initialProfessor
        : null
    )
  );

  let changeReady = false;
  $effect(() => {
    const slug = selectedSlug;
    if (!changeReady) {
      changeReady = true;
      return;
    }
    untrack(() => onProfessorChange?.(slug));
  });

  // Each professor's grades in this course term by term, letter grades
  // included, for narrowing to a span of terms. Fetched in the browser after
  // the page is up: nothing needs it until a span is picked, and until it
  // arrives a selected professor's chart draws from what the page came with.
  let byProfessor = $state<Map<string, ProfessorTerms> | null>(null);
  $effect(() => {
    const code = data.code;
    let cancelled = false;
    byProfessor = null;
    professorTermsOfCourse(code)
      .then((loaded) => {
        if (!cancelled) byProfessor = loaded;
      })
      .catch((error) => console.error('Loading grades by term failed:', error));
    return () => {
      cancelled = true;
    };
  });

  // The trend chart follows the selected professor like the distribution above it:
  // with one picked, it is their sections of this course, term by term.
  let trendTerms = $derived.by((): ProfessorTerm[] => {
    if (selectedSlug === null) return data.terms;
    const loaded = byProfessor?.get(selectedSlug);
    if (loaded !== undefined) return loaded.terms;
    const terms: ProfessorTerm[] = [];
    for (const group of data.termGroups) {
      const row = group.professors.find((professor) => professor.slug === selectedSlug);
      if (row !== undefined && row.graded !== null) {
        terms.push({ term: group.term, gpa: row.gpa, graded: row.graded, courseCount: 1 });
      }
    }
    return terms.reverse();
  });

  /** The chart needs two terms with enough students behind each. */
  function chartable(terms: ProfessorTerm[]): boolean {
    return terms.filter((term) => term.gpa !== null && term.graded >= MIN_GRADED_FOR_GPA).length > 1;
  }

  // A dot on the GPA scale switches the page to that professor instead of
  // leaving for their own page: the reader is comparing within this course.
  function pickFromScale(slug: string) {
    if (professors.some((professor) => professor.slug === slug)) selectedSlug = slug;
  }

  let selected = $derived(professors.find((professor) => professor.slug === selectedSlug) ?? null);
  let everyTerm = $derived(selected === null ? overall : selected.distribution);

  // A span of terms picked on the trend chart narrows the grade figures to it,
  // on top of the professor picked. It counts every term inside the span, the
  // ones too small to have a point on the chart included.
  let range = $state<TermRange | null>(null);
  let ranged = $derived(range === null ? null : sumTerms(trendTerms, range));
  // A span the scope has nothing in is let go: picking a professor who did
  // not teach in it should show that professor, not an empty page.
  $effect(() => {
    if (range !== null && ranged === null) range = null;
  });
  let activeRange = $derived(ranged === null ? null : range);
  let scoped = $derived(ranged ?? everyTerm);
  let showScopedGpa = $derived(scoped !== null && hasEnoughForGpa(scoped));

  // The header's rating follows the scope like everything else: the course's
  // own with nobody picked, that professor's in this course with one.
  let shownRating = $derived(selected === null ? data.rating.value : selected.rating);
  let shownCount = $derived(selected === null ? data.rating.count : selected.reviewCount);

  function termRange(professor: CourseProfessor): string | null {
    if (professor.firstTerm === null || professor.lastTerm === null) return null;
    return professor.firstTerm === professor.lastTerm
      ? formatSemester(professor.lastTerm)
      : `${formatSemester(professor.firstTerm)} – ${formatSemester(professor.lastTerm)}`;
  }

  function rowFor(professor: CourseProfessor): CourseRow {
    return {
      code: professor.slug,
      label: professor.name,
      gpa: gpaOf(professor.distribution),
      graded: professor.distribution?.graded ?? 0,
      range: termRange(professor),
      selectable: selectable(professor),
    };
  }

  let professorGroups = $derived.by((): CourseGroup[] => {
    const current = professors.filter((professor) => professor.current);
    const past = professors.filter((professor) => !professor.current);
    return [
      { title: 'Teaching it now', rows: current.map(rowFor) },
      { title: current.length > 0 ? 'Taught it before' : 'Professors', rows: past.map(rowFor) },
    ].filter((group) => group.rows.length > 0);
  });

  // This term's sections, for the chips under each professor. Fetched in the
  // browser so seat counts are as fresh as the planner's, and never fatal: the
  // page is complete without them.
  let currentSections = $state<CourseSections | null>(null);
  $effect(() => {
    const code = data.code;
    currentSections = null;
    if (!data.offered) return;
    let stale = false;
    sectionsOfCourse(code)
      .then((found) => {
        if (!stale) currentSections = found;
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
  });

  let pickerBar: HTMLDivElement | undefined = $state();
  let stuck = $state(false);

  $effect(() => {
    if (!pickerBar) return;

    let root: HTMLElement | null = pickerBar.parentElement;
    while (root && root !== document.documentElement && !/(auto|scroll)/.test(getComputedStyle(root).overflowY)) {
      root = root.parentElement;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        stuck = entry.intersectionRatio < 1;
      },
      {
        root: root === document.documentElement ? null : root,
        rootMargin: '-1px 0px 0px 0px',
        threshold: [1],
      }
    );

    observer.observe(pickerBar);
    return () => observer.disconnect();
  });

  let reviewsEl = $state<HTMLElement | null>(null);

  function scrollToReviews() {
    reviewsEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // PlanetTerp has a page per course too, listing every professor's reviews
  // for it. Offered only when some of the reviews behind the rating are theirs.
  let planetterpUrl = $derived(
    data.hasPlanetterpReviews ? `https://planetterp.com/course/${encodeURIComponent(data.code)}` : null
  );

  let showForm = $state(false);
  let reviewTotal = $state<number | null>(null);
  // A review is of a professor, so the form needs one before it can open.
  let writeSlug = $state<string | null>(null);
  let writeFor = $derived(professors.find((professor) => professor.slug === writeSlug) ?? null);
  let professorOptions = $derived(professors.map((professor) => ({ value: professor.slug, label: professor.name })));

  function openForm() {
    writeSlug = selectedSlug ?? (professors.length === 1 ? professors[0].slug : null);
    showForm = true;
    scrollToReviews();
  }

  let credits = $derived(data.info === null ? null : formatCredits(data.info.min_credits, data.info.max_credits));
</script>

<!-- Header: what, on the left; the two headline numbers, on the right. -->
<section class="flex flex-row flex-wrap items-start justify-between gap-x-8 gap-y-3">
  <!-- A course title is long, so on a phone it takes the whole row and the
       numbers drop beneath it instead of squeezing it into a column. -->
  <div class="min-w-0 flex-1 basis-full sm:basis-0">
    <h1 class="wrap-break-word text-3xl font-bold">
      {data.code}{#if data.info !== null}<span class="font-semibold">: {data.info.name}</span>{/if}
    </h1>
    <div class="text-text-secondary mt-1 flex flex-row flex-wrap items-center gap-2 text-sm">
      {#if credits !== null}
        <span>{credits} {credits === '1' ? 'credit' : 'credits'}</span>
        <span aria-hidden="true">·</span>
      {/if}
      {#if data.info?.gen_eds && data.info.gen_eds.length > 0}
        <span>Gen Ed: {data.info.gen_eds.join(', ')}</span>
        <span aria-hidden="true">·</span>
      {/if}
      {#if !data.offered}
        <span>
          Not offered in {TERM_NAME}{#if data.lastOffered !== null}, last offered {formatSemester(
              data.lastOffered
            )}{/if}
        </span>
      {:else}
        <a
          href={testudoLink(data.code)}
          target="_blank"
          rel="external noopener noreferrer"
          class="hover:text-orange inline-flex flex-row items-center gap-1 hover:underline"
        >
          View on Testudo
          <span class="sr-only">(opens in a new tab)</span>
          <ArrowUpRightFromSquareOutline class="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      {/if}
    </div>
  </div>

  <div class="flex shrink-0 flex-col items-end gap-1 max-sm:items-start">
    <span class="flex flex-row items-baseline gap-1.5 whitespace-nowrap text-lg font-semibold">
      <span>
        Avg GPA{selected === null ? '' : ` with ${selected.name.split(' ').at(-1)}`}{#if activeRange !== null}
          <span class="text-text-secondary ml-1 text-sm font-normal">({formatRange(activeRange)})</span>{/if}:
      </span>
      {#if scoped !== null && showScopedGpa && scoped.gpa !== null}
        <span class="text-orange text-2xl font-bold">{scoped.gpa.toFixed(2)}</span>
        <span class="text-text-secondary text-sm font-normal">/ 4.0</span>
      {:else}
        <span class="text-text-secondary text-base font-normal">not enough data</span>
      {/if}
    </span>
    <section aria-label="Rating" class="flex flex-row items-center gap-2">
      {#if shownRating !== null}
        <button onclick={scrollToReviews} class="flex flex-row items-center gap-2">
          <span class="text-orange whitespace-nowrap text-2xl font-bold">{shownRating.toFixed(1)}</span>
          <StarRating value={shownRating} size="text-xl" />
          <span class="text-text-secondary whitespace-nowrap text-sm hover:underline">
            ({shownCount.toLocaleString()})
          </span>
        </button>
        {#if selected === null}
          <CourseRatingInfo rating={data.rating} courseCode={data.code} />
        {/if}
      {:else}
        <button onclick={scrollToReviews} class="text-text-secondary whitespace-nowrap text-sm hover:underline">
          Not enough reviews yet.
        </button>
      {/if}
    </section>
  </div>
</section>

{#if data.info !== null && (data.info.description || (data.info.conditions?.length ?? 0) > 0)}
  <!-- Under the heading and across the full width: it describes the whole page,
     so it does not belong to either column below. -->
  <section aria-label="About this course" class="mt-4 flex flex-col gap-2">
    {#if data.info.description}
      <p class="text-text-primary/85 leading-7">{data.info.description}</p>
    {/if}
    <!-- Keyed by index: condition strings are not guaranteed unique. -->
    {#each data.info.conditions ?? [] as condition, i (i)}
      {@const split = condition.indexOf(':')}
      <!-- Fine print under the description: grey, with only its label picked out. -->
      <p class="text-text-secondary text-sm leading-6">
        {#if split > 0 && split < 40}
          <b class="text-text-primary/85 font-semibold">{condition.slice(0, split + 1)}</b>{condition.slice(split + 1)}
        {:else}
          {condition}
        {/if}
      </p>
    {/each}
  </section>
{/if}

{#if professors.length > 0}
  <div
    bind:this={pickerBar}
    class={[
      'bg-bg-primary mx-0! max-w-full! sticky -top-6 z-50 mt-6 border-b py-2 transition-[border-color,box-shadow] duration-200',
      stuck ? 'border-orange shadow-md' : 'border-outline/40',
    ]}
    role={selectableCount > 1 ? 'group' : undefined}
    aria-label={selectableCount > 1 ? 'Scope grades and reviews to a professor' : undefined}
  >
    <div class="mx-auto flex w-full max-w-[73rem] flex-row flex-wrap items-center gap-2 sm:gap-4">
      <div class="shrink-0">
        <CourseMenu
          id="course-professor"
          groups={professorGroups}
          bind:selected={selectedSlug}
          overallGpa={gpaOf(overall)}
          overallGraded={overall?.graded ?? 0}
          allowAll={selectableCount > 1}
          allLabel="All professors"
          noun="Professors"
        />
      </div>
      {#if selected !== null}
        <a
          href="{resolve('/professor/[slug]', { slug: selected.slug })}{courseQuery(data.code)}"
          class="text-text-secondary hover:text-orange shrink-0 text-sm hover:underline"
        >
          View {selected.name.split(' ').at(-1)}'s page
        </a>
      {/if}
      {#if stuck}
        <div class="flex min-w-0 flex-1 flex-row items-center justify-end gap-2" transition:fade={{ duration: 150 }}>
          <span class="min-w-0 truncate text-lg font-bold max-sm:hidden">{data.code}</span>
          {#if shownRating !== null}
            <span class="bg-outline h-8 w-px shrink-0 max-sm:hidden" aria-hidden="true"></span>
            <button
              onclick={scrollToReviews}
              class="text-orange hover:text-orange/80 shrink-0 text-lg font-bold"
              aria-hidden="true"
            >
              ★ {shownRating.toFixed(1)}
            </button>
          {/if}
        </div>
      {/if}
    </div>
  </div>
{/if}

<div
  class={[
    '@4xl:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] @4xl:gap-x-8 grid grid-cols-1 items-start',
    professors.length === 0 && 'border-outline/40 mt-6 border-t',
  ]}
>
  <div class="@4xl:order-2 @4xl:self-stretch @4xl:border-l @4xl:pl-8 border-outline/40 min-w-0">
    <div
      class="@4xl:sticky @4xl:top-10 @4xl:max-h-[calc(100svh-7.5rem)] @4xl:overflow-y-auto @4xl:overflow-x-hidden @4xl:-mx-2 @4xl:px-2 custom-scrollbar flex min-w-0 flex-col gap-4 pb-8 pt-4"
    >
      <section aria-label="Grade distribution">
        {#if scoped === null}
          <h3 class="mb-2 text-lg font-bold">Grade Distribution</h3>
          <p class="text-text-secondary text-sm">
            {#if selected !== null}
              No grades in {data.code} are attributed to {selected.name}.
            {:else}
              No grade data for {data.code} yet. Jupiterp's grade records cover Fall and Spring terms from 2010 onward, and
              arrive some months after a term ends.
            {/if}
          </p>
        {:else}
          <GradeDistribution
            distribution={scoped}
            compact
            scope={selected === null
              ? null
              : activeRange === null
                ? selected.name
                : (selected.name.split(' ').at(-1) ?? selected.name)}
            range={activeRange === null ? null : formatRange(activeRange)}
            onClear={() => (range = null)}
          />
          {#if selected !== null && showScopedGpa && scoped.gpa !== null}
            <div class="mt-4">
              <GpaScale
                gpa={scoped.gpa}
                instructorSlug={selected.slug}
                courseCode={data.code}
                compact
                onPick={pickFromScale}
                range={activeRange}
              />
            </div>
          {/if}
        {/if}
      </section>

      {#if data.terms.length > 1}
        <section aria-label="Grades over time" class="border-outline/40 border-t pt-4">
          <h3 class="mb-2 text-lg font-bold">
            GPA Over Time
            <span class="text-text-secondary text-sm font-normal">({selected?.name ?? 'all professors'})</span>
          </h3>
          {#if selected !== null && !chartable(trendTerms)}
            <p class="text-text-secondary text-sm">
              {selected.name} has not taught {data.code} in enough terms to chart.
            </p>
          {:else}
            <GradeTrend terms={trendTerms} compact timeScale selectable bind:range />
          {/if}
        </section>
      {/if}
    </div>
  </div>

  <!-- One rule between each block of the reading column, none above the first. -->
  <div
    class="@4xl:order-1 @4xl:mt-0 @4xl:border-t-0 border-outline/40 divide-outline/40 mt-6 flex min-w-0 flex-col divide-y border-t pb-6 *:py-5"
  >
    {#if data.termGroups.length > 0}
      <div>
        <CourseProfessors
          courseCode={data.code}
          termGroups={data.termGroups}
          {professors}
          selectable={selectableSlugs}
          current={currentSections}
          bind:selected={selectedSlug}
        />
      </div>
    {/if}

    {#snippet reviewForm()}
      <div class="flex flex-col gap-3 pb-2">
        <div class="flex flex-row flex-wrap items-center gap-x-3 gap-y-2">
          <span class="text-sm font-bold">Which professor did you have?</span>
          <SearchableSelect
            id="review-professor"
            label="Professor to review"
            options={professorOptions}
            bind:selected={writeSlug}
            placeholder="Choose a professor"
            widthClass="w-56"
            compact
            searchable={professorOptions.length > 8}
          />
          {#if writeFor === null}
            <button
              type="button"
              class="text-text-secondary text-sm hover:underline"
              onclick={() => (showForm = false)}
            >
              Cancel
            </button>
          {/if}
        </div>
        {#if writeFor !== null}
          {#key writeFor.slug}
            <ReviewForm
              instructorSlug={writeFor.slug}
              instructorName={writeFor.name}
              courseCodes={[data.code]}
              initialCourse={data.code}
              oncancel={() => (showForm = false)}
            />
          {/key}
        {/if}
      </div>
    {/snippet}

    <div class="flex flex-col [&>section]:mt-0">
      <ReviewList
        instructorSlug={selectedSlug}
        courseCode={data.code}
        heading={selected === null ? 'Reviews' : `Reviews of ${selected.name}`}
        showInstructor
        {planetterpUrl}
        onWrite={showForm || professors.length === 0 ? null : openForm}
        form={showForm ? reviewForm : undefined}
        bind:total={reviewTotal}
        bind:reviewsEl
      />

      {#if !showForm && professors.length > 0 && (reviewTotal ?? 0) >= 3}
        <button class="bg-orange text-bg-primary mt-4 self-start rounded-lg px-4 py-2 font-bold" onclick={openForm}>
          Write a review
        </button>
      {/if}
    </div>
  </div>
</div>

<footer class="text-text-secondary mt-8 flex flex-col gap-2 text-justify text-sm">
  <p>
    <b>Reviews:</b> Every review is of one professor in this course, and is manually approved by a moderator before
    publishing. Submitting one requires a UMD email address <b>(it cannot be seen by anyone)</b>.
  </p>
  <p>
    <b>Grade Data Source:</b> Obtained via public records requests from the UMD Office of the Registrar. It covers
    <b>Fall and Spring semesters only</b> (no Winter and Summer terms).
  </p>
  <p>
    <b>Instructor Discrepancy:</b> About a quarter of sections carry no instructor name in the registrar's records, so a professor's
    figures here may not cover every section they taught, and the course's own totals can exceed the sum of its professors'.
  </p>
</footer>
