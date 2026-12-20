<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).
Copyright (C) 2026 Andrew Cupps

Who has taught the course, term by term, newest first. Each professor carries
their overall rating, the same one their own page shows, and, once grades
exist for the term, the GPA of their sections of this course in it.

The list is also how the page is scoped to one professor: a plain click on a
name selects them (a modifier-click opens their page in a new tab), and selecting them again clears it. The bar above the list
names who is selected and links to their own page.
-->
<script lang="ts">
  import { resolve } from '$app/paths';
  import { formatSemester, MIN_GRADED_FOR_GPA } from '../../lib/course-planner/Grades';
  import type { CourseProfessor, CourseTermGroup } from '../../lib/course/CourseData';
  import { courseQuery } from '../../lib/professor/ProfessorData';
  import StarRating from '../professor/StarRating.svelte';
  import SectionChips from '../sections/SectionChips.svelte';
  import { openSeats, taughtBy, type CourseSections } from '../../lib/sections/CurrentSections';
  import { TERM_ID } from '#lib/term';

  interface Props {
    courseCode: string;
    termGroups: CourseTermGroup[];
    professors: CourseProfessor[];
    /** The professor the page is scoped to, by slug. */
    selected?: string | null;
    /** Professors with something to scope the page to. The rest stay links. */
    selectable?: Set<string>;
    /** This term's sections, once loaded. Listed under whoever teaches them. */
    current?: CourseSections | null;
  }

  let {
    courseCode,
    termGroups,
    professors,
    selected = $bindable(null),
    selectable = new Set(),
    current = null,
  }: Props = $props();

  /** Enough to cover this year and last without a wall of names. */
  const PREVIEW_TERMS = 4;

  let showAll = $state(false);
  let shown = $derived(showAll ? termGroups : termGroups.slice(0, PREVIEW_TERMS));
  function sectionsFor(term: number, slug: string) {
    if (current === null || String(term) !== TERM_ID) return [];
    return current.sections.filter((section) => taughtBy(section, slug));
  }

  function pick(event: MouseEvent, slug: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    selected = selected === slug ? null : slug;
  }

  let bySlug = $derived(new Map(professors.map((professor) => [professor.slug, professor])));

  // The expanded list scrolls inside itself. Nothing about a list that ends
  // on a row boundary says there is more below it, so the rows fade out at each
  // edge that still has more past it.
  let listEl = $state<HTMLDivElement | null>(null);
  let moreAbove = $state(false);
  let moreBelow = $state(false);

  function measure() {
    if (listEl === null) return;
    moreAbove = listEl.scrollTop > 2;
    moreBelow = listEl.scrollTop + listEl.clientHeight < listEl.scrollHeight - 2;
  }

  $effect(() => {
    void shown.length;
    void showAll;
    measure();
  });
</script>

<section aria-label="Professors by term">
  <h3 class="text-lg font-bold">Professors</h3>

  <!-- Expanded, the list scrolls inside itself, so a course with thirty terms
       does not push the reviews a screen and a half down the page. -->
  <div class="relative mt-1">
    <div
      bind:this={listEl}
      onscroll={measure}
      class={[
        'divide-outline/40 flex flex-col divide-y',
        showAll && 'custom-scrollbar max-h-96 overflow-y-auto overscroll-contain pr-3',
      ]}
    >
      {#each shown as group (group.term)}
        <div class="@lg:grid-cols-[8rem_minmax(0,1fr)] @lg:gap-x-4 grid grid-cols-1 gap-y-1 py-3 last:pb-1">
          <h4 class="font-semibold">{formatSemester(group.term)}</h4>
          <ul class="flex flex-col gap-0.5">
            {#each group.professors as professor (professor.slug)}
              {@const known = bySlug.get(professor.slug)}
              {@const teaching = sectionsFor(group.term, professor.slug)}
              <li class={['-mx-2 rounded-sm px-2 py-0.5', selected === professor.slug && 'bg-orange/15']}>
                <div class="@lg:flex-nowrap flex flex-row flex-wrap items-baseline justify-between gap-x-4">
                  {#if selectable.has(professor.slug)}
                    {@const picked = selected === professor.slug}
                    <span class="min-w-0">
                      <!-- A link, so a modifier-click or middle-click opens their page
                         in a new tab; only a plain click is taken over to select. -->
                      <a
                        href="{resolve('/professor/[slug]', { slug: professor.slug })}{courseQuery(courseCode)}"
                        class={[
                          'min-w-0 text-left font-medium hover:underline',
                          picked ? 'text-orange' : 'hover:text-orange',
                        ]}
                        aria-current={picked ? 'true' : undefined}
                        title={picked ? 'Show all professors' : `Show only ${professor.name}'s grades and reviews`}
                        onclick={(event) => pick(event, professor.slug)}
                      >
                        {professor.name}
                      </a>
                    </span>
                  {:else}
                    <a
                      href="{resolve('/professor/[slug]', { slug: professor.slug })}{courseQuery(courseCode)}"
                      class="hover:text-orange min-w-0 font-medium hover:underline"
                    >
                      {professor.name}
                    </a>
                  {/if}
                  <span class="text-text-secondary flex flex-row items-baseline gap-x-4 whitespace-nowrap text-sm">
                    <!-- Fixed columns, so the stars line up down the list whatever
                     the width of the count beside them. -->
                    <span class="grid grid-cols-[1.75rem_auto_3rem] items-baseline gap-x-1.5">
                      {#if known?.rating != null}
                        <span class="text-orange text-right font-bold">{known.rating.toFixed(1)}</span>
                        <span>
                          <span class="sr-only">out of 5</span>
                          <StarRating value={known.rating} size="text-sm" />
                        </span>
                        <span class="tabular-nums">({known.reviewCount.toLocaleString()})</span>
                      {:else}
                        <span class="col-span-2 col-start-2 row-start-1">No reviews yet</span>
                        <!-- Holds the star column's width on a row with no stars. -->
                        <span class="invisible col-start-2 row-start-1" aria-hidden="true">
                          <StarRating value={0} size="text-sm" />
                        </span>
                      {/if}
                    </span>
                    {#if professor.gpa !== null && (professor.graded ?? 0) >= MIN_GRADED_FOR_GPA}
                      <span class="w-20 text-right">
                        <span class="text-text-primary">{professor.gpa.toFixed(2)}</span> GPA
                      </span>
                    {:else if teaching.length > 0}
                      <!-- The term being registered for has no grades, so the
                         column says what matters for it instead. -->
                      {@const seats = openSeats(teaching)}
                      <span class="w-20 text-right">
                        {#if seats > 0}
                          <span class="text-text-primary">{seats.toLocaleString()}</span>
                          {seats === 1 ? 'seat' : 'seats'}
                        {:else}
                          Full
                        {/if}
                      </span>
                    {:else}
                      <!-- Kept as an empty column so the ratings line up across terms. -->
                      <span class={['w-20 text-right', !group.hasGrades && 'max-sm:hidden']}>
                        {group.hasGrades ? 'Few grades' : ''}
                      </span>
                    {/if}
                  </span>
                </div>
                {#if current && teaching.length > 0}
                  <div class="pb-1 pt-1">
                    <SectionChips course={current.course} sections={teaching} />
                  </div>
                {/if}
              </li>
            {/each}
          </ul>
        </div>
      {/each}
    </div>
    {#if showAll}
      <div
        class={[
          'bg-linear-to-b from-bg-primary pointer-events-none absolute inset-x-0 top-0 h-12 to-transparent transition-opacity',
          moreAbove ? 'opacity-100' : 'opacity-0',
        ]}
        aria-hidden="true"
      ></div>
      <div
        class={[
          'bg-linear-to-t from-bg-primary pointer-events-none absolute inset-x-0 bottom-0 h-12 to-transparent transition-opacity',
          moreBelow ? 'opacity-100' : 'opacity-0',
        ]}
        aria-hidden="true"
      ></div>
    {/if}
  </div>

  {#if termGroups.length > PREVIEW_TERMS}
    <button
      type="button"
      class="text-orange mt-1 text-sm font-semibold hover:underline"
      aria-expanded={showAll}
      onclick={() => (showAll = !showAll)}
    >
      {showAll ? 'Show fewer terms' : `Show all ${termGroups.length} terms`}
    </button>
  {/if}
</section>
