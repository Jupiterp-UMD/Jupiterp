<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).

The course info popout: details for one section on the schedule, shown beside
the block that was clicked. It closes on a click anywhere off it, on Escape,
or from its own close button.
-->
<script lang="ts" module>
  // Shared by every popout rather than reset each time one opens: someone who
  // wants prerequisites and descriptions wants them for the next class too.
  let showDetails: boolean = $state(false);
</script>

<script lang="ts">
  import type { CourseBasic, Section } from '@jupiterp/jupiterp';
  import { AngleRightOutline, CloseOutline } from '#lib/icons';
  import { formatCredits, testudoLink } from '../../../lib/course-planner/Formatting';
  import { dismissCourseInfo } from '../../../lib/course-planner/CourseInfoDismiss';
  import { courseInfoKey } from '../../../lib/course-planner/ClassMeetingUtils';
  import { CourseInfoAnchorStore, CourseInfoPairStore } from '../../../stores/CoursePlannerStores';
  import InstructorListing from '../course-search/InstructorListing.svelte';
  import MeetingListing from '../course-search/MeetingListing.svelte';
  import SeatData from '../course-search/SeatData.svelte';
  import CourseCondition from '../course-search/CourseCondition.svelte';

  interface Props {
    course: CourseBasic;
    section: Section;
    /** The scrolling schedule element the popout is positioned inside */
    container: HTMLElement | null;
    /**
     * Anything that moves or resizes the schedule's blocks. Only read so that
     * the popout follows its block when the schedule is laid out again.
     */
    layoutKey: unknown;
  }

  let { course, section, container, layoutKey }: Props = $props();

  /** Space between the popout and the block it describes */
  const ANCHOR_GAP = 8;
  /** Space kept between the popout and the edges of the schedule */
  const EDGE_MARGIN = 8;

  let popout: HTMLDivElement | null = $state(null);
  let popoutWidth: number = $state(0);
  let popoutHeight: number = $state(0);
  let position: { left: number; top: number } | null = $state(null);
  let maxHeight: number | null = $state(null);

  let hasDetails = $derived((course.conditions != null && course.conditions.length > 0) || course.description != null);

  let infoKey = $derived(courseInfoKey(course.courseCode, section.sectionCode));

  /**
   * The block to sit beside. Normally the one that was clicked. Looked up by
   * what it shows each time, since the schedule rebuilds its blocks whenever
   * selections change. If this section has no such block (its meeting times
   * changed, say), any block of the section is the next best thing.
   */
  function findAnchor(anchorKey: string | null): HTMLElement | null {
    if (container === null) {
      return null;
    }
    const ofSection = `[data-course-info-key="${CSS.escape(infoKey)}"]`;
    const clicked =
      anchorKey === null
        ? null
        : container.querySelector<HTMLElement>(`${ofSection}[data-course-info-anchor="${CSS.escape(anchorKey)}"]`);
    return clicked ?? container.querySelector<HTMLElement>(ofSection);
  }

  function clamp(value: number, min: number, max: number): number {
    // `min` wins when the range is empty, so an oversized popout stays
    // pinned to the top/left edge, where its heading is.
    return Math.max(min, Math.min(value, max));
  }

  $effect(() => {
    // Read for their reactivity only: each one changes where the popout
    // belongs without changing anything else this effect looks at.
    void layoutKey;
    void popoutWidth;
    void popoutHeight;

    const anchorKey = $CourseInfoAnchorStore;
    const anchor = findAnchor(anchorKey);
    if (container === null || popout === null || anchor === null) {
      return;
    }

    // Keep the store naming the block the popout is actually beside, so that
    // block is the one that reads as open and closes the popout on a click.
    const besideKey = anchor.dataset.courseInfoAnchor ?? null;
    if (besideKey !== anchorKey) {
      CourseInfoAnchorStore.set(besideKey);
    }

    // Everything below is in the container's own scrolled coordinate space,
    // which is what an absolutely positioned child is placed in.
    const containerRect = container.getBoundingClientRect();
    const anchorRect = anchor.getBoundingClientRect();
    const originX = containerRect.left + container.clientLeft - container.scrollLeft;
    const originY = containerRect.top + container.clientTop - container.scrollTop;
    const anchorLeft = anchorRect.left - originX;
    const anchorRight = anchorRect.right - originX;
    const anchorTop = anchorRect.top - originY;
    const anchorBottom = anchorRect.bottom - originY;

    const minLeft = container.scrollLeft + EDGE_MARGIN;
    const maxLeft = container.scrollLeft + container.clientWidth - EDGE_MARGIN - popout.offsetWidth;
    const minTop = container.scrollTop + EDGE_MARGIN;
    const maxTop = container.scrollTop + container.clientHeight - EDGE_MARGIN - popout.offsetHeight;

    const rightOfAnchor = anchorRight + ANCHOR_GAP;
    const leftOfAnchor = anchorLeft - ANCHOR_GAP - popout.offsetWidth;

    let left: number;
    let top: number;
    if (rightOfAnchor <= maxLeft) {
      left = rightOfAnchor;
      top = clamp(anchorTop, minTop, maxTop);
    } else if (leftOfAnchor >= minLeft) {
      left = leftOfAnchor;
      top = clamp(anchorTop, minTop, maxTop);
    } else {
      // No room beside the block (a phone-width schedule): go under it, or
      // over it, and only cover the block itself when neither fits.
      left = clamp(anchorLeft, minLeft, maxLeft);
      const below = anchorBottom + ANCHOR_GAP;
      const above = anchorTop - ANCHOR_GAP - popout.offsetHeight;
      if (below <= maxTop) {
        top = below;
      } else if (above >= minTop) {
        top = above;
      } else {
        top = clamp(below, minTop, maxTop);
      }
    }

    // Blocks are sized in percentages, so these are rarely whole pixels, and
    // a box that starts between pixels is drawn with its border and contents
    // nudged by a different fraction on each axis: enough to make the close
    // button look closer to one edge than the other. Snap to the pixel grid of
    // the window, which is not always that of the container.
    position = {
      left: Math.round(originX + left) - originX,
      top: Math.round(originY + top) - originY,
    };
    maxHeight = container.clientHeight - 2 * EDGE_MARGIN;
  });

  function close() {
    CourseInfoPairStore.set(null);
    CourseInfoAnchorStore.set(null);
  }
</script>

<!-- Not painted until it has been measured and placed, so it never flashes in
     the corner first. -->
<div
  bind:this={popout}
  use:dismissCourseInfo={close}
  bind:offsetWidth={popoutWidth}
  bind:offsetHeight={popoutHeight}
  role="dialog"
  aria-label="Course info for {course.courseCode} section {section.sectionCode}"
  style="left: {position?.left ?? 0}px; top: {position?.top ?? 0}px;{maxHeight === null
    ? ''
    : ` max-height: ${maxHeight}px;`}"
  class="border-outline bg-bg-primary text-text-primary custom-scrollbar absolute z-20 w-80 max-w-[calc(100%-1rem)] overflow-y-auto rounded-lg border px-3 py-2 text-left text-sm font-normal shadow-lg"
  class:invisible={position === null}
>
  <div class="flex flex-row items-start gap-2">
    <div class="grow text-base leading-snug">
      <span class="font-bold">{course.courseCode}</span>
      <span class="text-text-secondary">Section {section.sectionCode}</span>
      <div>{course.name}</div>
    </div>
    <button
      class="hover:bg-hover -mr-1.5 -mt-0.5 rounded-md p-0.5"
      title="Close (Esc)"
      aria-label="Close course info"
      onclick={close}
    >
      <CloseOutline class="h-5 w-5" />
    </button>
  </div>

  <div class="text-text-secondary">
    {formatCredits(course.minCredits, course.maxCredits)} credits{#if course.genEds != null && course.genEds.length > 0}
      &middot; GenEd {course.genEds.map((genEd) => genEd.code).join(', ')}
    {/if}
  </div>

  <!-- Section info. Keyed by index: instructor names and meetings are not
       guaranteed unique, and a duplicate key is fatal in Svelte 5. -->
  <div class="pt-2">
    {#each section.instructors as instructor, i (i)}
      <InstructorListing
        {instructor}
        slug={section.instructorSlugs?.[i]}
        profsHover={false}
        removeHoverSection={() => {}}
      />
    {/each}
    {#each section.meetings as meeting, i (i)}
      <MeetingListing {meeting} condensed={true} locationHover={false} removeHoverSection={() => {}} />
    {/each}
    <SeatData {section} />
  </div>

  {#if hasDetails}
    <button
      class="text-text-secondary hover:text-text-primary flex w-full flex-row items-center pt-1 text-left"
      aria-expanded={showDetails}
      onclick={() => (showDetails = !showDetails)}
    >
      <div class="-ml-1 transition-transform" class:rotate-90={showDetails}>
        <AngleRightOutline class="h-4 w-4" />
      </div>
      <span>{showDetails ? 'Hide details' : 'Show details'}</span>
    </button>
    {#if showDetails}
      <div class="leading-snug">
        {#if course.conditions != null}
          {#each course.conditions as condition, i (i)}
            <CourseCondition {condition} />
          {/each}
        {/if}
        {#if course.description != null}
          {course.description}
        {/if}
      </div>
    {/if}
  {/if}

  <div class="pt-1">
    <a
      href={testudoLink(course.courseCode)}
      class="text-orange hover:bg-hover rounded-md underline"
      rel="external noopener noreferrer"
      target="_blank"
    >
      View on Testudo
    </a>
  </div>
</div>
