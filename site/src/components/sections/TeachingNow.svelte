<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).
Copyright (C) 2026 Andrew Cupps

What a professor teaches in the term being registered for: each course with
its open seats and section numbers, the counterpart of the current term's rows
on a course page. Renders nothing for a professor with no sections this term.
-->
<script lang="ts">
  import { resolve } from '$app/paths';
  import { TERM_NAME } from '#lib/term';
  import { openSeats, sectionsOfInstructor, type CourseSections } from '../../lib/sections/CurrentSections';
  import SectionChips from './SectionChips.svelte';

  interface Props {
    slug: string;
    /** Courses to look in: the ones this professor is known to teach lately. */
    courseCodes: string[];
  }

  let { slug, courseCodes }: Props = $props();

  // Fetched in the browser, like the planner's, so seat counts are current.
  let teaching = $state<CourseSections[]>([]);
  $effect(() => {
    const [who, codes] = [slug, courseCodes];
    teaching = [];
    let stale = false;
    sectionsOfInstructor(who, codes)
      .then((found) => {
        if (!stale) teaching = found;
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
  });
</script>

{#if teaching.length > 0}
  <section aria-label="Teaching in {TERM_NAME}" class="border-outline/40 mb-5 border-b pb-5">
    <h3 class="text-lg font-bold">Teaching in {TERM_NAME}</h3>
    <ul class="divide-outline/40 mt-1 flex flex-col divide-y">
      {#each teaching as entry (entry.course.courseCode)}
        {@const seats = openSeats(entry.sections)}
        <li class="flex flex-col gap-1.5 py-3 last:pb-0">
          <div class="flex flex-row items-baseline justify-between gap-x-4">
            <a
              href={resolve('/course/[code]', { code: entry.course.courseCode })}
              class="hover:text-orange min-w-0 hover:underline"
            >
              <span class="font-semibold">{entry.course.courseCode}</span>
              <span class="text-text-secondary">{entry.course.name}</span>
            </a>
            <span class="text-text-secondary shrink-0 whitespace-nowrap text-sm">
              {#if seats > 0}
                <span class="text-text-primary">{seats.toLocaleString()}</span>
                {seats === 1 ? 'seat' : 'seats'}
              {:else}
                Full
              {/if}
            </span>
          </div>
          <SectionChips course={entry.course} sections={entry.sections} preview={8} />
        </li>
      {/each}
    </ul>
  </section>
{/if}
