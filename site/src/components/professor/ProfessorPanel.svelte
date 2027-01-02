<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).
Copyright (C) 2026 Andrew Cupps

The whole professor page, rendered two ways. The `/professor/[slug]` route
server-renders it for SEO; the planner opens the same component in a modal.
Neither knows about the other -- this takes a fully-loaded data object and
renders it.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { resolve } from '$app/paths';
  import { fade } from 'svelte/transition';
  import { formatRange, professorTermsOfCourse, sumTerms, type TermRange } from '../../lib/grades/TermRange';
  import { formatSemesterRange, gpaOf, hasEnoughForGpa, MIN_GRADED_FOR_GPA } from '../../lib/course-planner/Grades';
  import { compareCourseCodes, type ProfessorData, type ProfessorTerm } from '../../lib/professor/ProfessorData';
  import { ratingBreakdown } from '../../lib/professor/Rating';
  import CourseMenu, { type CourseGroup, type CourseRow } from './CourseMenu.svelte';
  import GpaScale from './GpaScale.svelte';
  import GradeDistribution from './GradeDistribution.svelte';
  import GradeTrend from './GradeTrend.svelte';
  import RatingBreakdownCard from './RatingBreakdownCard.svelte';
  import ReviewForm from './ReviewForm.svelte';
  import ReviewList from './ReviewList.svelte';
  import TeachingNow from '../sections/TeachingNow.svelte';
  import CompareWith from './CompareWith.svelte';
  import StarRating from './StarRating.svelte';

  interface Props {
    data: ProfessorData;
    initialCourse?: string | null;
    onCourseChange?: (code: string | null) => void;
  }

  let { data, initialCourse = null, onCourseChange }: Props = $props();

  let rating = $derived(ratingBreakdown(data.instructor));
  let overall = $derived(data.overall);

  /** Courses worth showing a GPA for, largest first. */
  let courses = $derived(data.courses);

  let totalCourses = $derived(courses.filter((course) => hasEnoughForGpa(course.distribution)));

  // What the course menu offers, for the list of this term's courses to offer too.
  let scopableCodes = $derived(new Set(totalCourses.length > 1 ? totalCourses.map((course) => course.courseCode) : []));

  let allCourseCodes = $derived(
    [...new Set([...data.recentCourseCodes, ...data.courses.map((course) => course.courseCode)])].sort(
      compareCourseCodes
    )
  );

  let compareDefault = $derived(data.recentCourseCodes[0] ?? data.courses[0]?.courseCode ?? null);

  let selectedCode = $state<string | null>(
    untrack(() =>
      initialCourse !== null &&
      totalCourses.length > 1 &&
      totalCourses.some((course) => course.courseCode === initialCourse)
        ? initialCourse
        : null
    )
  );

  let courseChangeReady = false;
  $effect(() => {
    const code = selectedCode;
    if (!courseChangeReady) {
      courseChangeReady = true;
      return;
    }
    untrack(() => onCourseChange?.(code));
  });

  let selectedCourse = $derived(courses.find((course) => course.courseCode === selectedCode) ?? null);
  let everyTerm = $derived(selectedCourse?.distribution ?? overall);

  // The trend chart follows the course picker like the distribution above it.
  // Per-term figures for one professor in one course are not part of the page's
  // own data, so they are fetched when a course is picked and kept. Until they
  // arrive, and if they cannot be had, the chart stays on every course and its
  // heading says so.
  let courseTerms = $state<Record<string, ProfessorTerm[]>>({});

  $effect(() => {
    const code = selectedCode;
    if (code === null || untrack(() => courseTerms[code]) !== undefined) return;
    professorTermsOfCourse(code)
      .then((professors) => {
        courseTerms[code] = professors.get(data.instructor.slug)?.terms ?? [];
      })
      .catch((error) => console.error('Loading the course trend failed:', error));
  });

  let trendCode = $derived(selectedCode !== null && courseTerms[selectedCode] !== undefined ? selectedCode : null);
  let trendTerms = $derived(trendCode === null ? data.terms : courseTerms[trendCode]);

  // A span of terms picked on the trend chart narrows the grade figures to it,
  // on top of the course picked. It counts every term inside the span, the
  // ones too small to have a point on the chart included.
  let range = $state<TermRange | null>(null);
  let ranged = $derived(range === null ? null : sumTerms(trendTerms, range));
  // A span the scope has nothing in is let go: picking a course they did not
  // teach in it should show that course, not an empty page.
  $effect(() => {
    if (range !== null && ranged === null) range = null;
  });
  let activeRange = $derived(ranged === null ? null : range);
  let scoped = $derived(ranged ?? everyTerm);
  let showScopedGpa = $derived(scoped !== null && hasEnoughForGpa(scoped));

  /** The chart needs two terms with enough students behind each. */
  function chartable(terms: ProfessorTerm[]): boolean {
    return terms.filter((term) => term.gpa !== null && term.graded >= MIN_GRADED_FOR_GPA).length > 1;
  }

  function rowFor(code: string): CourseRow {
    const dist = courses.find((course) => course.courseCode === code)?.distribution ?? null;
    return {
      code,
      gpa: gpaOf(dist),
      graded: dist?.graded ?? 0,
      range: dist === null ? null : formatSemesterRange(dist),
      // The rule the old dropdown applied: a course scopes the page only when
      // it has enough graded students for a GPA, and there is a choice to make.
      selectable: dist !== null && hasEnoughForGpa(dist) && totalCourses.length > 1,
    };
  }

  /** What is being taught now first, then everything else with grade history. */
  let courseGroups = $derived.by((): CourseGroup[] => {
    const current = [...data.recentCourseCodes].sort(compareCourseCodes);
    const past = courses
      .filter((course) => !data.recentCourseCodes.includes(course.courseCode))
      .sort((x, y) => y.distribution.graded - x.distribution.graded)
      .map((course) => course.courseCode);
    return [
      { title: 'Teaching this term', rows: current.map(rowFor) },
      { title: current.length > 0 ? 'Previously taught' : 'Courses taught', rows: past.map(rowFor) },
    ].filter((group) => group.rows.length > 0);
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
        // When sticky, it is partially clipped by the -1px margin, making intersectionRatio < 1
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

  // Scroll to the reviews section when the user clicks the "reviews" link in the header.
  let reviewsEl = $state<HTMLElement | null>(null);

  function scrollToReviews() {
    if (!reviewsEl) return;
    reviewsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // Where to read this professor's reviews when Jupiterp has none of its own.
  // The list below shows only Jupiterp's, so for a professor nobody has
  // reviewed here yet, PlanetTerp is the only place their reviews are.
  //
  // PlanetTerp's slug, not Jupiterp's: they diverged when Jupiterp's were
  // regenerated from names. And only with PlanetTerp reviews behind it --
  // about two in three professors PlanetTerp lists have none, and a link to an
  // empty page is a dead end.
  let planetterpUrl = $derived(
    data.instructor.pt_slug && (data.instructor.pt_review_count ?? 0) > 0
      ? `https://planetterp.com/professor/${encodeURIComponent(data.instructor.pt_slug)}`
      : null
  );

  let showForm = $state(false);
  let reviewTotal = $state<number | null>(null);

  // The form opens under the reviews heading whichever button asked for it, so
  // the one at the foot of a long list brings the reader back up to it.
  function openForm() {
    showForm = true;
    scrollToReviews();
  }
</script>

<!-- Header: who, on the left; the two headline numbers, on the right. -->
<section class="flex flex-row flex-wrap items-start justify-between gap-x-8 gap-y-3">
  <div class="min-w-0 flex-1">
    <h1 class="wrap-break-word text-3xl font-bold">{data.instructor.name}</h1>
    <div class="text-text-secondary mt-1 flex flex-row flex-wrap items-center gap-2 text-sm">
      {#if data.departments.length > 0}
        <span>{data.departments.slice(0, 3).join(', ')}</span>
      {/if}
      {#if data.departments.length > 0}
        <span aria-hidden="true">·</span>
      {/if}
      {#if data.instructor.is_active}
        <span class="text-orange font-semibold">Currently teaching</span>
      {:else}
        <span>Not teaching this term</span>
      {/if}
    </div>
  </div>

  <div class="flex shrink-0 flex-col items-end gap-1">
    <span class="flex flex-row items-baseline gap-1.5 whitespace-nowrap text-lg font-semibold">
      <span>
        Avg GPA{selectedCode === null ? '' : ` in ${selectedCode}`}{#if activeRange !== null}
          <span class="text-text-secondary ml-1 text-sm font-normal">({formatRange(activeRange)})</span>{/if}:
      </span>
      {#if scoped !== null && showScopedGpa && scoped.gpa !== null}
        <span class="text-orange text-2xl font-bold">{scoped.gpa.toFixed(2)}</span>
        <span class="text-text-secondary text-sm font-normal">/ 4.0</span>
      {:else}
        <span class="text-text-secondary text-base font-normal">not enough data</span>
      {/if}
    </span>
    <!-- A section rather than one big button: the breakdown's info button sits
         inside it, and a button cannot contain another. -->
    <section aria-label="Rating" class="flex flex-row items-center gap-2">
      {#if rating.display !== null}
        <button onclick={scrollToReviews} class="flex flex-row items-center gap-2">
          <span class="text-orange whitespace-nowrap text-2xl font-bold">{rating.display.toFixed(1)}</span>
          <StarRating value={rating.display} size="text-xl" />
          <span class="text-text-secondary whitespace-nowrap text-sm hover:underline">({rating.count})</span>
        </button>
        <RatingBreakdownCard {rating} {planetterpUrl} />
      {:else}
        <button onclick={scrollToReviews} class="text-text-secondary whitespace-nowrap text-sm hover:underline">
          Not enough reviews yet.
        </button>
      {/if}
    </section>
  </div>
</section>

{#if totalCourses.length > 0}
  <div
    bind:this={pickerBar}
    class={[
      'bg-bg-primary mx-0! max-w-full! sticky -top-6 z-50 mt-6 border-b py-2 transition-[border-color,box-shadow] duration-200',
      // A rule under the bar at all times, so the columns below have something
      // to hang from; it turns orange once the bar is pinned.
      stuck ? 'border-orange shadow-md' : 'border-outline/40',
    ]}
    role={totalCourses.length > 1 ? 'group' : undefined}
    aria-label={totalCourses.length > 1 ? 'Scope grades and reviews to a course' : undefined}
  >
    <!-- Once the bar sticks, the header has scrolled away, so the bar carries
           the name and rating to keep the reader oriented. -->
    <div class="mx-auto flex w-full max-w-[73rem] flex-row flex-wrap items-center gap-2 sm:gap-4">
      <div class="shrink-0">
        <CourseMenu
          id="grades-course"
          groups={courseGroups}
          bind:selected={selectedCode}
          overallGpa={gpaOf(overall)}
          overallGraded={overall?.graded ?? 0}
          allowAll={totalCourses.length > 1}
        />
      </div>
      {#if selectedCode !== null}
        <a
          href={resolve('/course/[code]', { code: selectedCode })}
          class="text-text-secondary hover:text-orange shrink-0 text-sm hover:underline"
        >
          View {selectedCode} page
        </a>
      {/if}
      {#if stuck && rating.display !== null}
        <div class="flex min-w-0 flex-1 flex-row items-center justify-end gap-2" transition:fade={{ duration: 150 }}>
          <span class="min-w-0 truncate text-lg font-bold max-sm:hidden">{data.instructor.name}</span>
          <span class="bg-outline h-8 w-px shrink-0 max-sm:hidden" aria-hidden="true"></span>
          <button
            onclick={scrollToReviews}
            class="text-orange hover:text-orange/80 shrink-0 text-lg font-bold"
            aria-hidden="true"
          >
            ★ {rating.display.toFixed(1)}
          </button>
        </div>
      {/if}
      <div class="ml-auto">
        <CompareWith
          slug={data.instructor.slug}
          name={data.instructor.name}
          courses={allCourseCodes}
          preferredCourse={selectedCode ?? initialCourse ?? compareDefault}
        />
      </div>
    </div>
  </div>
{:else if allCourseCodes.length > 0}
  <div class="mt-6 flex justify-end">
    <CompareWith
      slug={data.instructor.slug}
      name={data.instructor.name}
      courses={allCourseCodes}
      preferredCourse={selectedCode ?? initialCourse ?? compareDefault}
    />
  </div>
{/if}

<!-- Reviews on the left, where the reading happens; the grade cards on the
     right, pinned under the course bar so they stay in view while the reviews
     scroll. On a narrow screen the grades come first and nothing is pinned. -->
<div class="@4xl:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] @4xl:gap-x-8 grid grid-cols-1 items-start">
  <!-- The stretched cell carries the rule between the columns, so it runs the
       full height of the reviews; the pinned block sits inside it. -->
  <div class="@4xl:order-2 @4xl:self-stretch @4xl:border-l @4xl:pl-8 border-outline/40 min-w-0">
    <!-- The trend chart bleeds 8px past its column so its end labels are not
         cut off. A box that scrolls vertically also scrolls sideways for
         anything that pokes out of it, so the box is widened by that 8px
         instead, and what is left is clipped rather than scrolled. -->
    <div
      class="@4xl:sticky @4xl:top-10 @4xl:max-h-[calc(100svh-7.5rem)] @4xl:overflow-y-auto @4xl:overflow-x-hidden @4xl:-mx-2 @4xl:px-2 custom-scrollbar flex min-w-0 flex-col gap-4 pb-8 pt-4"
    >
      <section aria-label="Grade distribution">
        {#if scoped === null}
          <h3 class="mb-2 text-lg font-bold">Grade Distribution</h3>
          <p class="text-text-secondary text-sm">
            No grade data is linked to this instructor. Jupiterp's grade records cover Fall and Spring terms from 2010
            onward and name an instructor for about three quarters of sections, so a professor who teaches only in
            Summer or Winter, or whose sections were never attributed, will have none.
          </p>
        {:else}
          <GradeDistribution
            distribution={scoped}
            compact
            scope={selectedCode}
            range={activeRange === null ? null : formatRange(activeRange)}
            onClear={() => (range = null)}
          />
          <!-- With a course picked, the same card carries the comparison against
             everyone else who taught it. -->
          {#if selectedCode !== null && showScopedGpa && scoped.gpa !== null}
            <div class="mt-4">
              <GpaScale
                gpa={scoped.gpa}
                instructorSlug={data.instructor.slug}
                courseCode={selectedCode}
                compact
                range={trendCode === selectedCode ? activeRange : null}
              />
            </div>
          {/if}
        {/if}
      </section>

      {#if data.terms.length > 1}
        <section aria-label="Grades over time" class="border-outline/40 border-t pt-4">
          <h3 class="mb-2 text-lg font-bold">
            GPA Over Time
            <span class="text-text-secondary text-sm font-normal">({trendCode ?? 'all courses'})</span>
          </h3>
          {#if trendCode !== null && !chartable(trendTerms)}
            <p class="text-text-secondary text-sm">
              Not enough terms of {trendCode} with this professor to chart. Choose "All courses" to see their GPA over time.
            </p>
          {:else}
            <GradeTrend terms={trendTerms} compact timeScale selectable bind:range />
          {/if}
        </section>
      {/if}
    </div>
  </div>

  <div
    class="@4xl:order-1 @4xl:mt-0 @4xl:border-t-0 border-outline/40 mt-6 min-w-0 border-t pb-6 pt-5 [&>section:first-child]:mt-0"
  >
    {#snippet reviewForm()}
      <div class="pb-2">
        <ReviewForm
          instructorSlug={data.instructor.slug}
          instructorName={data.instructor.name}
          courseCodes={allCourseCodes}
          oncancel={() => (showForm = false)}
        />
      </div>
    {/snippet}

    <TeachingNow
      slug={data.instructor.slug}
      courseCodes={data.recentCourseCodes}
      selectable={scopableCodes}
      bind:selected={selectedCode}
    />

    <ReviewList
      instructorSlug={data.instructor.slug}
      courseCode={selectedCode}
      {planetterpUrl}
      onWrite={showForm ? null : openForm}
      form={showForm ? reviewForm : undefined}
      bind:total={reviewTotal}
      bind:reviewsEl
    />

    <!-- A second way in at the foot of a list long enough to need one. -->
    {#if !showForm && (reviewTotal ?? 0) >= 3}
      <button class="bg-orange text-bg-primary mt-4 rounded-lg px-4 py-2 font-bold" onclick={openForm}>
        Write a review
      </button>
    {/if}
  </div>
</div>

<!-- Caveats. These generate "your numbers are wrong" reports if left
       implicit, because every one of them is invisible in the figures. -->
<footer class="text-text-secondary mt-8 flex flex-col gap-2 text-justify text-sm">
  <p>
    <b>Privacy & Moderation:</b> Requires a UMD email address to submit a review <b>(it cannot be seen by anyone)</b>.
    Every review is manually approved by a moderator before publishing.
  </p>
  <p>
    <b>Grade Data Source:</b> Obtained via public records requests from the UMD Office of the Registrar. It covers
    <b>Fall and Spring semesters only</b> (no Winter and Summer terms).
  </p>
  <p>
    <b>Instructor Discrepancy:</b> About a quarter of sections carry no instructor name in the registrar's records. Those
    attributed to the instructor of the lecture are unambiguously listed, otherwise left unattributed. Therefore, a professor's
    totals here may not cover everything they taught.
  </p>
</footer>
