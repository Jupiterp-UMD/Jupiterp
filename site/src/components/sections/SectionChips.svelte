<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).
Copyright (C) 2026 Andrew Cupps

A row of section numbers for one course, each of which opens that section's
times, rooms and seats, and can put it on the reader's schedule.

The numbers alone, because a section's meetings do not fit in a chip: a
lecture, a discussion and a lab are three lines, not a label. The details open
in the flow of the page, under the chips, so they are never clipped by a
scrolling list or pushed off the side of a phone.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { resolve } from '$app/paths';
  import type { CourseBasic, Section } from '@jupiterp/jupiterp';
  import { ArrowUpRightFromSquareOutline } from '#lib/icons';
  import { formatClassDayTime, formatLocation, testudoLink } from '../../lib/course-planner/Formatting';
  import { addToSchedule, removeFromSchedule, scheduledSections, sectionKey } from '../../lib/sections/CurrentSections';

  interface Props {
    course: CourseBasic;
    sections: Section[];
    /** How many chips to show before the rest fold into "+N". */
    preview?: number;
    /** Name the instructors in the details, for a page that is not theirs. */
    showInstructors?: boolean;
  }

  let { course, sections, preview = 4, showInstructors = false }: Props = $props();

  let expanded = $state(false);
  let openCode = $state<string | null>(null);
  let scheduled = $state(new Set<string>());

  // Local storage, so only once this is in the browser.
  onMount(() => {
    scheduled = scheduledSections();
  });

  let shown = $derived(expanded || sections.length <= preview + 1 ? sections : sections.slice(0, preview));
  let hidden = $derived(sections.length - shown.length);
  let open = $derived(sections.find((section) => section.sectionCode === openCode) ?? null);

  function add(section: Section) {
    addToSchedule(course, section);
    scheduled = scheduledSections();
  }

  function remove(section: Section) {
    removeFromSchedule(section);
    scheduled = scheduledSections();
  }
</script>

<div class="flex flex-col gap-2">
  <div class="flex flex-row flex-wrap items-center gap-1.5">
    {#each shown as section (section.sectionCode)}
      {@const added = scheduled.has(sectionKey(section))}
      {@const isOpen = openCode === section.sectionCode}
      <button
        type="button"
        class={[
          'rounded-sm px-1.5 py-0.5 text-xs font-medium tabular-nums',
          isOpen ? 'bg-orange/20 text-orange' : 'bg-text-primary/10 hover:bg-text-primary/20',
          !isOpen && section.openSeats === 0 && 'text-text-secondary',
        ]}
        aria-expanded={isOpen}
        title={`Section ${section.sectionCode}: ${section.openSeats} of ${section.totalSeats} seats open`}
        onclick={() => (openCode = isOpen ? null : section.sectionCode)}
      >
        {section.sectionCode}{#if added}<span aria-hidden="true">&nbsp;✓</span><span class="sr-only">
            , on your schedule
          </span>{/if}
      </button>
    {/each}
    {#if hidden > 0}
      <button
        type="button"
        class="text-text-secondary hover:text-orange px-1 text-xs font-medium hover:underline"
        onclick={() => (expanded = true)}
      >
        +{hidden}
        <span class="sr-only">more sections</span>
      </button>
    {/if}
  </div>

  {#if open !== null}
    {@const added = scheduled.has(sectionKey(open))}
    <div class="bg-text-primary/5 flex flex-col gap-2 rounded-sm px-3 py-2.5 text-sm">
      <div class="flex flex-row flex-wrap items-baseline justify-between gap-x-4">
        <span class="font-semibold">{course.courseCode} section {open.sectionCode}</span>
        <span class="text-text-secondary">
          {#if open.totalSeats > 0}
            {open.openSeats} of {open.totalSeats} seats open{#if open.openSeats === 0}, waitlist {open.waitlist}{/if}{#if open.holdfile != null && open.holdfile > 0},
              holdfile {open.holdfile}{/if}
          {/if}
        </span>
      </div>
      {#if showInstructors && open.instructors.length > 0}
        <span class="text-text-secondary">{open.instructors.join(', ')}</span>
      {/if}
      <ul class="flex flex-col gap-0.5">
        <!-- Keyed by index: two meetings can be identical. -->
        {#each open.meetings as meeting, i (i)}
          <li class="flex flex-row flex-wrap justify-between gap-x-4">
            {#if typeof meeting === 'string'}
              <span>{meeting === 'OnlineAsync' ? 'Online, no set time' : meeting}</span>
            {:else}
              <span>{formatClassDayTime(meeting.classtime)}</span>
              <span class="text-text-secondary">{formatLocation(meeting.location)}</span>
            {/if}
          </li>
        {/each}
      </ul>
      <div class="flex flex-row flex-wrap items-center gap-x-4 gap-y-1 pt-1">
        {#if added}
          <span class="font-semibold"><span aria-hidden="true">✓</span> On your schedule</span>
          <a href={resolve('/')} class="text-orange font-semibold hover:underline">View in planner</a>
          <button type="button" class="text-text-secondary hover:underline" onclick={() => open && remove(open)}>
            Remove
          </button>
        {:else}
          <button
            type="button"
            class="border-orange text-orange hover:bg-orange/15 rounded-lg border px-3 py-1 font-semibold"
            onclick={() => open && add(open)}
          >
            Add to schedule
          </button>
        {/if}
        <a
          href={testudoLink(course.courseCode, open.sectionCode)}
          target="_blank"
          rel="external noopener noreferrer"
          class="text-text-secondary hover:text-orange ml-auto inline-flex flex-row items-center gap-1 hover:underline"
        >
          View on Testudo
          <span class="sr-only">(opens in a new tab)</span>
          <ArrowUpRightFromSquareOutline class="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>
    </div>
  {/if}
</div>
