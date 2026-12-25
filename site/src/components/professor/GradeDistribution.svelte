<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).
Copyright (C) 2026 Andrew Cupps

Letter-grade distribution as vertical bars, one per bucket, each stacked into
its plus / plain / minus letters with the same shading as the planner's bars.
W appears in grey because a withdrawal is not a grade.
-->
<script lang="ts">
  import {
    bucketPercent,
    BUCKET_LETTERS,
    GRADE_BUCKETS,
    type GradeBucket,
    type GradeDistribution,
    type LetterGrade,
  } from '../../lib/course-planner/Grades';

  interface Props {
    distribution: GradeDistribution;
    /** A shorter chart, for where it shares a column with others. */
    compact?: boolean;
    /** What the chart is narrowed to, shown beside the heading: a course or a professor. */
    scope?: string | null;
    /** The span of terms it is narrowed to, already worded, shown after the scope. */
    range?: string | null;
    /** Called to go back to every term. With a range, a "Clear" link calls it. */
    onClear?: () => void;
  }

  let { distribution, compact = false, scope = null, range = null, onClear }: Props = $props();
  let narrowedTo = $derived([scope, range].filter((part) => part !== null).join(' · '));

  const FILL: Record<LetterGrade, string> = {
    'A+': 'bg-grade-strong',
    A: 'bg-grade-mid',
    'A-': 'bg-grade-soft',
    'B+': 'bg-grade-strong',
    B: 'bg-grade-mid',
    'B-': 'bg-grade-soft',
    'C+': 'bg-grade-strong',
    C: 'bg-grade-mid',
    'C-': 'bg-grade-soft',
    'D+': 'bg-grade-strong',
    D: 'bg-grade-mid',
    'D-': 'bg-grade-soft',
    F: 'bg-grade-strong',
    W: 'bg-mid-gray',
    Other: '',
  };

  function letterPercent(letter: LetterGrade): string {
    if (distribution.barTotal === 0) return '0';
    const count = distribution.letters[letter];
    const percent = Math.round((count / distribution.barTotal) * 100);
    return percent === 0 && count > 0 ? '<1' : percent.toString();
  }

  let chart: HTMLDivElement | undefined = $state();

  let tip = $state<{ letter: LetterGrade; x: number; y: number; flip: boolean } | null>(null);
  let hovered = $derived(tip?.letter ?? null);

  function showTip(letter: LetterGrade, segment: HTMLElement) {
    if (!chart) return;
    const seg = segment.getBoundingClientRect();
    const box = chart.getBoundingClientRect();
    const flip = seg.left + seg.width / 2 - box.left > box.width * 0.6;
    tip = {
      letter,
      x: (flip ? seg.left : seg.right) - box.left + (flip ? -10 : 10),
      y: seg.top + seg.height / 2 - box.top,
      flip,
    };
  }

  let tallest = $derived(Math.max(1, ...GRADE_BUCKETS.map((bucket) => distribution.buckets[bucket])));
  function height(bucket: GradeBucket): number {
    return (distribution.buckets[bucket] / tallest) * 85;
  }
</script>

<div class="flex flex-col gap-2">
  <!-- What it is narrowed to moves to a second line as one piece when the
       heading runs out of room, so "Clear" is never left on a line alone. -->
  <h4 class="flex flex-row flex-wrap items-baseline gap-x-1.5 text-lg font-bold">
    <span>Grade Distribution</span>
    {#if narrowedTo !== ''}
      <span class="text-text-secondary text-sm font-normal">
        ({narrowedTo})
        {#if range !== null && onClear !== undefined}
          <button type="button" class="text-orange ml-1 hover:underline" onclick={onClear}>Clear</button>
        {/if}
      </span>
    {/if}
  </h4>

  <div bind:this={chart} class="relative grid {compact ? 'h-36' : 'h-56'} grid-cols-6 items-end gap-3 sm:gap-5">
    {#each GRADE_BUCKETS as bucket (bucket)}
      {@const hoveredHere = hovered !== null && BUCKET_LETTERS[bucket].includes(hovered) ? hovered : null}
      <div class="flex h-full flex-col justify-end gap-1.5">
        <span class="text-center font-semibold">{bucketPercent(distribution, bucket)}%</span>
        <div
          style="height: {height(bucket)}%"
          class="min-h-0.75 flex flex-col overflow-hidden rounded-t-md transition-[height] duration-300"
          role="presentation"
          onmouseleave={() => (tip = null)}
        >
          {#each BUCKET_LETTERS[bucket] as letter (letter)}
            <div
              style="flex: {distribution.letters[letter]}"
              class="{FILL[letter]} cursor-default transition-[opacity,filter]"
              class:grayscale={hoveredHere !== null && hoveredHere !== letter}
              class:opacity-50={hoveredHere !== null && hoveredHere !== letter}
              role="presentation"
              onmouseenter={(event) => showTip(letter, event.currentTarget)}
            ></div>
          {/each}
        </div>
      </div>
    {/each}

    {#if tip}
      <div
        style="left: {tip.x}px; top: {tip.y}px; transform: translate({tip.flip ? '-100%' : '0'}, -50%)"
        class="bg-text-primary text-bg-primary pointer-events-none absolute z-10 flex flex-col whitespace-nowrap rounded-lg px-3 py-2 shadow-lg"
      >
        <span class="text-base font-bold">{tip.letter.replace('-', '−')} · {letterPercent(tip.letter)}%</span>
        <span class="text-sm">{distribution.letters[tip.letter].toLocaleString()} students</span>
      </div>
    {/if}
  </div>

  <div class="border-outline -mt-2 grid grid-cols-6 gap-3 border-t pt-2 sm:gap-5">
    {#each GRADE_BUCKETS as bucket (bucket)}
      <span class="text-text-secondary text-center text-sm">{bucket}</span>
    {/each}
  </div>
</div>
