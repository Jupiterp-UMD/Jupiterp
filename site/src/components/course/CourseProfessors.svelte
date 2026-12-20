<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).
Copyright (C) 2026 Andrew Cupps

Who has taught the course, term by term, newest first. Each professor carries
their overall rating, the same one their own page shows, and, once grades
exist for the term, the GPA of their sections of this course in it.
-->
<script lang="ts">
  import { resolve } from '$app/paths';
  import { formatSemester, MIN_GRADED_FOR_GPA } from '../../lib/course-planner/Grades';
  import type { CourseProfessor, CourseTermGroup } from '../../lib/course/CourseData';
  import { courseQuery } from '../../lib/professor/ProfessorData';
  import StarRating from '../professor/StarRating.svelte';

  interface Props {
    courseCode: string;
    termGroups: CourseTermGroup[];
    professors: CourseProfessor[];
  }

  let { courseCode, termGroups, professors }: Props = $props();

  /** Enough to cover this year and last without a wall of names. */
  const PREVIEW_TERMS = 4;

  let showAll = $state(false);
  let shown = $derived(showAll ? termGroups : termGroups.slice(0, PREVIEW_TERMS));
  let bySlug = $derived(new Map(professors.map((professor) => [professor.slug, professor])));
</script>

<section aria-label="Professors by term">
  <h3 class="text-lg font-bold">Professors</h3>

  <div class="divide-outline/40 mt-1 flex flex-col divide-y">
    {#each shown as group (group.term)}
      <div class="@lg:grid-cols-[8rem_minmax(0,1fr)] @lg:gap-x-4 grid grid-cols-1 gap-y-1 py-3 last:pb-1">
        <h4 class="font-semibold">{formatSemester(group.term)}</h4>
        <ul class="flex flex-col gap-1.5">
          {#each group.professors as professor (professor.slug)}
            {@const known = bySlug.get(professor.slug)}
            <li class="flex flex-row flex-wrap items-baseline justify-between gap-x-4">
              <a
                href="{resolve('/professor/[slug]', { slug: professor.slug })}{courseQuery(courseCode)}"
                class="hover:text-orange min-w-0 font-medium hover:underline"
              >
                {professor.name}
              </a>
              <span class="text-text-secondary flex flex-row items-baseline gap-x-4 whitespace-nowrap text-sm">
                {#if known?.rating != null}
                  <span class="flex flex-row items-baseline gap-1.5">
                    <span class="text-orange font-bold">{known.rating.toFixed(1)}</span>
                    <span class="sr-only">out of 5</span>
                    <StarRating value={known.rating} size="text-sm" />
                    <span>({known.reviewCount.toLocaleString()})</span>
                  </span>
                {:else}
                  <span>No reviews yet</span>
                {/if}
                {#if professor.gpa !== null && (professor.graded ?? 0) >= MIN_GRADED_FOR_GPA}
                  <span class="w-20 text-right">
                    <span class="text-text-primary">{professor.gpa.toFixed(2)}</span> GPA
                  </span>
                {:else}
                  <!-- Kept as an empty column so the ratings line up across terms. -->
                  <span class={['w-20 text-right', !group.hasGrades && 'max-sm:hidden']}>
                    {group.hasGrades ? 'Few grades' : ''}
                  </span>
                {/if}
              </span>
            </li>
          {/each}
        </ul>
      </div>
    {/each}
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
