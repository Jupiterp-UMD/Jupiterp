<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).
Copyright (C) 2026 Andrew Cupps

The small "i" beside a course's rating, explaining where the number comes from:
a course has no reviews of its own, only its professors' reviews in it.
-->
<script lang="ts" module>
  // Each card's id is its own; see RatingBreakdownCard.
  let instances = 0;

  function nextCardId(): string {
    instances += 1;
    return `course-rating-card-${instances}`;
  }
</script>

<script lang="ts">
  import { clickoutside } from '@svelte-put/clickoutside';
  import { HALF_LIFE_YEARS, REVIEW_CAP, type CourseRating } from '../../lib/course/CourseRating';

  interface Props {
    rating: CourseRating;
    courseCode: string;
  }

  let { rating, courseCode }: Props = $props();

  const cardId = nextCardId();
  let open = $state(false);
</script>

<svelte:window
  onkeydown={(event) => {
    if (open && event.key === 'Escape') open = false;
  }}
/>

<span class="relative inline-flex" use:clickoutside onclickoutside={() => (open = false)}>
  <button
    type="button"
    class="hover:border-orange hover:text-orange inline-flex h-4 w-4 items-center justify-center rounded-full border text-[0.625rem] font-bold leading-none transition-colors {open
      ? 'border-orange text-orange'
      : 'border-text-secondary text-text-secondary'}"
    aria-label="How this rating is calculated"
    aria-expanded={open}
    aria-controls={open ? cardId : undefined}
    onclick={() => (open = !open)}
  >
    i
  </button>

  {#if open}
    <div
      id={cardId}
      role="dialog"
      aria-label="How this rating is calculated"
      class="border-outline bg-bg-primary text-text-primary absolute right-0 top-full z-[60] mt-2 w-72 max-w-[calc(100vw-2rem)] cursor-default rounded-lg border-2 p-3 text-left text-sm font-normal shadow-lg"
    >
      <div class="pb-2 text-xs font-bold">How this rating is calculated</div>
      <p class="leading-snug">
        Reviews are of a professor, not a course. This is the average of how {rating.professors === 1
          ? 'the one professor reviewed'
          : `${rating.professors} professors were rated`} in {courseCode}, from {rating.count.toLocaleString()}
        {rating.count === 1 ? 'review' : 'reviews'}.
      </p>
      <p class="text-text-secondary mt-2 text-xs leading-snug">
        Professors who taught it recently count the most: one who last taught it {HALF_LIFE_YEARS} years ago counts half as
        much. A professor's reviews count up to the first {REVIEW_CAP}, so one heavily reviewed professor does not
        decide the number alone.
      </p>
    </div>
  {/if}
</span>
