<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).

-->
<script lang="ts">
  import { getClasstimeBounds, schedulify } from '../../lib/course-planner/Schedule';
  import { getColorFromNumber } from '../../lib/course-planner/ClassMeetingUtils';
  import { splitCourseCode } from '../../lib/course-planner/Formatting';
  import type { ClassMeetingExtended, Schedule, ScheduleBlock, ScheduleSelection } from '../../types';

  interface Props {
    /** Sections and, for a planner schedule, the user's custom events */
    selections: ScheduleBlock[];
  }

  let { selections }: Props = $props();

  const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

  const EMPTY_SCHEDULE: Schedule = {
    monday: [],
    tuesday: [],
    wednesday: [],
    thursday: [],
    friday: [],
    other: [],
  };

  // A single malformed section (e.g. an unexpected day code) must never
  // take down the whole results gallery, so failures degrade to empty.
  function safeSchedulify(sel: ScheduleBlock[]): Schedule {
    try {
      return schedulify(sel);
    } catch (e) {
      console.error('Failed to render generated schedule:', e);
      return EMPTY_SCHEDULE;
    }
  }

  function computeBounds(s: Schedule): { start: number; end: number } {
    const { earliestStart, latestEnd } = getClasstimeBounds(s);
    if (earliestStart === Number.MAX_SAFE_INTEGER) {
      return { start: 8, end: 16 };
    }
    let start = earliestStart;
    let end = latestEnd;
    const diff = end - start;
    if (diff < 8) {
      start -= Math.floor((8 - diff) / 2);
      end += Math.ceil((8 - diff) / 2);
    }
    return { start, end };
  }

  function decStart(meeting: ScheduleSelection['section']['meetings'][number]) {
    return typeof meeting === 'string' ? 0 : meeting.classtime.start;
  }
  function decEnd(meeting: ScheduleSelection['section']['meetings'][number]) {
    return typeof meeting === 'string' ? 0 : meeting.classtime.end;
  }
  // A custom event's "course code" is its name, which has no department and
  // number to split across two lines.
  function blockLabel(cm: ClassMeetingExtended): string {
    return cm.userEvent ? cm.courseCode : splitCourseCode(cm.courseCode);
  }

  let schedule = $derived(safeSchedulify(selections));
  let days = $derived([schedule.monday, schedule.tuesday, schedule.wednesday, schedule.thursday, schedule.friday]);
  let hasOther = $derived(schedule.other.length > 0);
  // Time window: fit all timed meetings, with a minimum 8-hour window.
  let bounds = $derived(computeBounds(schedule));
  let span = $derived(bounds.end - bounds.start);
</script>

<div class="flex flex-col">
  <div class="flex h-44 flex-row">
    {#each days as day, dayIndex (dayIndex)}
      <div class="flex grow basis-0 flex-col">
        <div class="text-center text-[10px] font-semibold opacity-70">
          {DAY_LABELS[dayIndex]}
        </div>
        <div class="relative grow">
          {#each day as cm (cm)}
            {#if typeof cm.meeting !== 'string'}
              <div
                style="top: {((decStart(cm.meeting) - bounds.start) / span) * 100}%;
									height: {((decEnd(cm.meeting) - decStart(cm.meeting)) / span) * 100}%;
									width: {(1 / cm.conflictTotal) * 100}%;
									left: {((cm.conflictIndex - 1) / cm.conflictTotal) * 100}%;
									background-color: {getColorFromNumber(cm.colorNumber)};"
                class="@container rounded-xs absolute overflow-hidden text-[8px] leading-tight text-black"
                title={cm.userEvent ? cm.courseCode : `${cm.courseCode} ${cm.sectionCode}`}
              >
                {#if cm.userEvent}
                  <span class="block truncate px-0.5 font-semibold">{cm.courseCode}</span>
                {:else}
                  <!-- The department and number sit on one line when the block
                       is wide enough and stack when it is not (a class sharing
                       its column with one it overlaps). Neither is ever broken
                       mid-word: a block too narrow for even that clips it. -->
                  <span
                    class="@max-[2.5rem]:flex-col @max-[1.5rem]:px-px @max-[1.5rem]:text-[6.5px] @max-[1.5rem]:tracking-tight flex flex-row gap-x-[0.25em] whitespace-nowrap px-0.5 font-semibold"
                  >
                    <span>{cm.courseCode.slice(0, 4)}</span>
                    <span>{cm.courseCode.slice(4)}</span>
                  </span>
                {/if}
              </div>
            {/if}
          {/each}
        </div>
      </div>
    {/each}
  </div>
  {#if hasOther}
    <div
      class="border-border mt-1 flex flex-row flex-wrap
				gap-1 border-t pt-1"
    >
      {#each schedule.other as cm (cm)}
        <span
          style="background-color: {getColorFromNumber(cm.colorNumber)};"
          class="rounded-xs px-1 text-[9px] text-black"
        >
          {blockLabel(cm)}
          {typeof cm.meeting === 'string' ? '(async)' : `(${cm.meeting.classtime.days})`}
        </span>
      {/each}
    </div>
  {/if}
</div>
