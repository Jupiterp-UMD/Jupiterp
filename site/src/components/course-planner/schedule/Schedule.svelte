<!-- 
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).

-->
<script lang="ts">
  import { getClasstimeBounds, schedulify, appendHoveredSection } from '../../../lib/course-planner/Schedule';
  import ScheduleDay from './ScheduleDay.svelte';
  import ScheduleBackground from './ScheduleBackground.svelte';
  import CourseInfoPopout from './CourseInfoPopout.svelte';
  import {
    HoveredSectionStore,
    CurrentScheduleStore,
    CourseInfoAnchorStore,
    CourseInfoPairStore,
  } from '../../../stores/CoursePlannerStores';
  import type { Schedule, ScheduleBlock, ScheduleSelection } from '../../../types';
  import type { CourseBasic, Section } from '@jupiterp/jupiterp';
  import { chainScroll } from '../../../lib/course-planner/ChainScroll';
  import { PlannerState } from '../../../stores/CoursePlannerStores';

  let { earliest = $bindable(8), latest = $bindable(16), h = $bindable(0) } = $props();

  // Internal reactive states for schedule dimensions
  let earliestClassStart = $state(earliest);
  let latestClassEnd = $state(latest);
  let bgHeight = $state(h);

  // Synchronize internal calculations upward back into the $bindable props safely
  $effect.pre(() => {
    earliest = earliestClassStart;
  });
  $effect.pre(() => {
    latest = latestClassEnd;
  });
  $effect.pre(() => {
    h = bgHeight;
  });

  let plannerState: { isDesktop: boolean; chainScrollParent: HTMLElement | null } = $state({
    isDesktop: false,
    chainScrollParent: null,
  });
  PlannerState.subscribe((state) => {
    plannerState = state;
  });

  let hoveredSection: ScheduleSelection | null = $state(null);
  HoveredSectionStore.subscribe((stored) => {
    hoveredSection = stored;
  });

  let selections: ScheduleBlock[] = $state([]);
  CurrentScheduleStore.subscribe((stored) => {
    selections = stored.selections;
  });

  // Calculate schedule strictly as a $derived rune
  let schedule: Schedule = $derived(schedulify(appendHoveredSection(selections, hoveredSection)));

  let dayCount = $derived(schedule.saturday?.length ? 6 : 5);

  $effect(() => {
    const selectionsWithHovered = appendHoveredSection(selections, hoveredSection);

    if (selectionsWithHovered.length === 0) {
      earliestClassStart = 8;
      latestClassEnd = 16;
    } else {
      const bounds = getClasstimeBounds(schedule);
      let localStart = bounds.earliestStart;
      let localEnd = bounds.latestEnd;

      const boundDiff = localEnd - localStart;
      if (boundDiff < 8) {
        localStart -= Math.floor((8 - boundDiff) / 2);
        localEnd += Math.floor((8 - boundDiff) / 2);
      }

      if (localStart === -5 && localEnd === 5) {
        localStart = 8;
        localEnd = 16;
      }

      if (localStart < 0) {
        localEnd -= localStart;
        localStart = 0;
      }
      if (localEnd > 24) {
        localStart -= localEnd - 24;
        localEnd = 24;
      }

      // Avoid layout loops by checking equality before setting states
      if (earliestClassStart !== localStart) earliestClassStart = localStart;
      if (latestClassEnd !== localEnd) latestClassEnd = localEnd;
    }
  });

  // The section the course info popout is open on, if any
  let courseInfoPair = $derived($CourseInfoPairStore);

  let selectedSelection = $derived.by(() => {
    const pair = courseInfoPair;
    if (pair === null) return null;
    return (
      selections.find(
        (selection): selection is ScheduleSelection =>
          'course' in selection &&
          selection.course.courseCode === pair.courseCode &&
          selection.section.sectionCode === pair.sectionCode
      ) ?? null
    );
  });

  let courseInfoCourse: CourseBasic | null = $derived(selectedSelection?.course ?? null);
  let courseInfoSection: Section | null = $derived(selectedSelection?.section ?? null);

  // Close the popout if its section leaves the schedule. Cleared in the store
  // rather than locally, so the blocks agree that nothing is open.
  $effect(() => {
    if (courseInfoPair !== null && selectedSelection === null) {
      CourseInfoPairStore.set(null);
      CourseInfoAnchorStore.set(null);
    }
  });

  let elt: HTMLDivElement | null = $state(null);
  let innerWidth: number = $state(0);
  let scheduleContainerHeight: number = $state(0);
  let scheduleElement: HTMLDivElement | null = $state(null);

  // Everything that can move a block on the schedule, for the popout to follow
  let scheduleLayout = $derived([
    schedule,
    earliestClassStart,
    latestClassEnd,
    bgHeight,
    scheduleContainerHeight,
    innerWidth,
  ]);
</script>

<svelte:window bind:innerWidth />

<!-- Course search results & dept suggestions [min-height: 20rem - 9rem = 11rem]-->
<div
  bind:this={scheduleElement}
  id="planner-schedule"
  class="chain-scroll-only custom-scrollbar -pl-3 relative order-1 flex h-[calc(100svh-11rem)] min-h-80 w-full flex-row overflow-auto text-center text-lg font-medium lg:order-2 lg:mr-1 lg:h-[calc(100svh-3rem)]"
  use:chainScroll={{
    parent: plannerState.chainScrollParent,
    enabled: !plannerState.isDesktop,
    element: scheduleElement,
  }}
  bind:clientHeight={scheduleContainerHeight}
>
  <div
    bind:this={elt}
    style="height:calc(100% - 1.5rem)"
    class="relative grid grow pl-9 2xl:pl-11"
    style:grid-template-columns={`repeat(${dayCount + Number(schedule.other.length > 0)}, minmax(0, 1fr))`}
  >
    <!-- Background lines for the schedule -->
    <!-- format-check exempt 2 -->
    <div
      style="width: {schedule.other.length == 0 ? 'calc(100% - 8px)' : (100 * dayCount) / (dayCount + 1) + '%'};"
      class="absolute bottom-0 left-1 top-6 z-0"
    >
      <ScheduleBackground bind:earliest={earliestClassStart} bind:latest={latestClassEnd} bind:h={bgHeight} />
    </div>

    <!-- ClassTimes by day -->
    <ScheduleDay name="Mon" classes={schedule.monday} bind:earliestClassStart bind:latestClassEnd bind:bgHeight />
    <ScheduleDay name="Tue" classes={schedule.tuesday} bind:earliestClassStart bind:latestClassEnd bind:bgHeight />
    <ScheduleDay name="Wed" classes={schedule.wednesday} bind:earliestClassStart bind:latestClassEnd bind:bgHeight />
    <ScheduleDay name="Thu" classes={schedule.thursday} bind:earliestClassStart bind:latestClassEnd bind:bgHeight />
    <ScheduleDay name="Fri" classes={schedule.friday} bind:earliestClassStart bind:latestClassEnd bind:bgHeight />

    {#if schedule.saturday?.length}
      <ScheduleDay name="Sat" classes={schedule.saturday} bind:earliestClassStart bind:latestClassEnd bind:bgHeight />
    {/if}

    <!-- 'Other' classes (OnlineAsync, Unspecified) -->
    {#if schedule.other.length > 0}
      <ScheduleDay name="Other" classes={schedule.other} type="Other" {bgHeight} />
    {/if}
  </div>

  {#if courseInfoCourse !== null && courseInfoSection !== null}
    <CourseInfoPopout
      course={courseInfoCourse}
      section={courseInfoSection}
      container={scheduleElement}
      layoutKey={scheduleLayout}
    />
  {/if}
</div>
