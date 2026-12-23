<!-- 
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).

A preview of one of the user's other schedules, shown while its row in the
schedule picker is hovered: a small week grid and the list of what is on it,
so a schedule can be told apart from the others without switching to it.
-->
<script lang="ts">
  import MiniSchedule from '../../schedule-generator/MiniSchedule.svelte';
  import { getColorFromNumber } from '../../../lib/course-planner/ClassMeetingUtils';
  import type { StoredSchedule } from '../../../types';

  interface Props {
    schedule: StoredSchedule;
    /** The hovered row */
    anchor: DOMRect;
    /** The schedule picker, which the preview sits beside rather than over */
    picker: DOMRect;
  }

  let { schedule, anchor, picker }: Props = $props();

  /** Space between the preview and the picker */
  const GAP = 8;
  /** Space kept between the preview and the edges of the window */
  const EDGE_MARGIN = 8;
  /** Height of the site's navbar, which the preview stays below */
  const NAVBAR_HEIGHT = 48;

  let width: number = $state(0);
  let height: number = $state(0);
  let innerWidth: number = $state(0);
  let innerHeight: number = $state(0);

  function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(value, max));
  }

  let position = $derived.by(() => {
    if (width === 0 || height === 0) {
      return null;
    }
    const minTop = NAVBAR_HEIGHT + EDGE_MARGIN;
    const maxTop = innerHeight - EDGE_MARGIN - height;
    const beside = picker.right + GAP;
    if (beside + width <= innerWidth - EDGE_MARGIN) {
      return { left: Math.round(beside), top: Math.round(clamp(anchor.top, minTop, maxTop)) };
    }
    // No room beside the picker (it spans a phone-width window): go above the
    // row, over the schedule, so the other rows stay readable.
    const left = clamp(anchor.left, EDGE_MARGIN, innerWidth - EDGE_MARGIN - width);
    const above = anchor.top - GAP - height;
    return { left: Math.round(left), top: Math.round(above >= minTop ? above : anchor.bottom + GAP) };
  });

  let credits = $derived(
    schedule.selections.reduce(
      (total, selection) => total + ('course' in selection ? selection.course.minCredits : 0),
      0
    )
  );
</script>

<svelte:window bind:innerWidth bind:innerHeight />

<!-- Purely visual: it never takes the pointer, so moving down the list of
     schedules is not interrupted by the preview of the one above. Not painted
     until it has been measured and placed. -->
<div
  bind:offsetWidth={width}
  bind:offsetHeight={height}
  style="left: {position?.left ?? 0}px; top: {position?.top ?? 0}px;"
  class="border-outline bg-bg-primary text-text-primary pointer-events-none fixed z-30 w-64 rounded-lg border px-3 py-2 text-left text-sm font-normal shadow-lg"
  class:invisible={position === null}
  role="tooltip"
>
  <div class="flex flex-row items-baseline gap-2 pb-1">
    <span class="min-w-0 grow truncate font-bold">{schedule.scheduleName}</span>
    {#if schedule.selections.length > 0}
      <span class="text-text-secondary shrink-0">{credits} credits</span>
    {/if}
  </div>

  {#if schedule.selections.length === 0}
    <div class="text-text-secondary">Nothing on this schedule yet.</div>
  {:else}
    <MiniSchedule selections={schedule.selections} />

    <!-- Keyed by index: two sections of one course, or two events with the
         same name, are allowed, and a duplicate key is fatal in Svelte 5. -->
    <div class="grid grid-cols-2 gap-x-3 pt-2 text-xs">
      {#each schedule.selections as selection, i (i)}
        <div class="flex min-w-0 flex-row items-center gap-1.5">
          <span
            style="background-color: {getColorFromNumber(selection.colorNumber)};"
            class="rounded-xs h-2.5 w-2.5 shrink-0"
          ></span>
          {#if 'course' in selection}
            <span class="truncate">
              <span class="font-bold">{selection.course.courseCode}</span>
              {selection.section.sectionCode}
            </span>
          {:else}
            <span class="truncate">{selection.name}</span>
          {/if}
        </div>
      {/each}
    </div>
  {/if}
</div>
