<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).
Copyright (C) 2026 Andrew Cupps
GPA over terms, as an inline SVG line chart.

Deliberately not a charting library: this is one series of at most ~32 points,
and pulling in a dependency for it would cost more than it saves. The line is
drawn in the theme's orange, and every point is also present in a
visually-hidden table so the trend is not conveyed by shape alone.
-->
<script lang="ts">
  import { formatSemester } from '../../lib/course-planner/Grades';
  import { MIN_GRADED_FOR_GPA } from '../../lib/course-planner/Grades';
  import type { ProfessorTerm } from '../../lib/professor/ProfessorData';
  import type { TermRange } from '../../lib/grades/TermRange';

  interface Props {
    terms: ProfessorTerm[];
    /** A shorter chart, for where it shares a column with others. */
    compact?: boolean;
    /**
     * Space the points by when the terms were, not evenly. A professor who
     * skipped two years then shows a two-year gap, and the year labels along
     * the bottom fall at a steady pace however unevenly they taught.
     */
    timeScale?: boolean;
    /**
     * Let the reader pick a span of terms: a click takes one term, a drag takes
     * every term it crosses, and the shortcuts under the chart take the usual
     * spans. The page narrows its other grade figures to match.
     */
    selectable?: boolean;
    /** The span picked, both ends included. Null for every term. */
    range?: TermRange | null;
  }

  let { terms, compact = false, timeScale = false, selectable = false, range = $bindable(null) }: Props = $props();
  let chartHeight = $derived(compact ? 'h-32' : 'h-52');

  // Terms with too few graded students are dropped rather than plotted: a
  // three-student section swinging the line to 4.0 reads as a real trend.
  let points = $derived(
    terms.filter((term) => term.gpa !== null && term.graded >= MIN_GRADED_FOR_GPA) as (ProfessorTerm & {
      gpa: number;
    })[]
  );

  // A fixed 2.0-4.0 band rather than a fitted one. Auto-scaling to the data
  // turns a 0.05 wobble into a dramatic slope, which is the most common way a
  // chart like this misleads.
  const MIN_GPA = 2;
  const MAX_GPA = 4;
  const Y_TICKS = [4, 3, 2];

  /**
   * A term as a point in time, in years. Spring and Fall are taken as half a
   * year apart, which is how they read on a chart, not the five and seven
   * months the calendar gives them.
   */
  function when(term: number): number {
    return Math.floor(term / 100) + (term % 100 >= 7 ? 0.5 : 0);
  }

  let start = $derived(points.length === 0 ? 0 : when(points[0].term));
  let span = $derived(points.length === 0 ? 0 : when(points[points.length - 1].term) - start);

  function x(index: number): number {
    if (points.length <= 1) return 50;
    if (timeScale && span > 0) return ((when(points[index].term) - start) / span) * 100;
    return (index / (points.length - 1)) * 100;
  }

  function y(gpa: number): number {
    const clamped = Math.min(MAX_GPA, Math.max(MIN_GPA, gpa));
    return (1 - (clamped - MIN_GPA) / (MAX_GPA - MIN_GPA)) * 100;
  }

  let average = $derived.by(() => {
    const graded = points.reduce((sum, point) => sum + point.graded, 0);
    return graded === 0 ? null : points.reduce((sum, point) => sum + point.gpa * point.graded, 0) / graded;
  });

  function tickHidden(tick: number): boolean {
    return average !== null && Math.abs(y(tick) - y(average)) < 10;
  }

  let linePoints = $derived(points.map((point, i) => `${x(i)},${y(point.gpa)}`).join(' '));

  let yearTicks = $derived.by(() => {
    if (timeScale && span > 0) {
      // One label per calendar year the chart covers, where that year begins.
      const years: { year: number; x: number }[] = [];
      for (let year = Math.ceil(start); year <= start + span; year++) {
        years.push({ year, x: ((year - start) / span) * 100 });
      }
      const step = Math.max(1, Math.ceil(years.length / 6));
      // Counted back from the newest, so the latest year is always labelled.
      return years.filter((_, i) => (years.length - 1 - i) % step === 0);
    }
    const firsts: { year: number; x: number }[] = [];
    points.forEach((point, i) => {
      const year = Math.floor(point.term / 100);
      if (firsts.length === 0 || firsts[firsts.length - 1].year !== year) firsts.push({ year, x: x(i) });
    });
    const step = Math.max(1, Math.ceil(firsts.length / 6));
    return firsts.filter((_, i) => i % step === 0);
  });

  /**
   * The strip of the chart that belongs to each point for hovering: from
   * halfway to the point before it to halfway to the one after.
   */
  let columns = $derived(
    points.map((_, i) => {
      const here = x(i);
      const left = i === 0 ? here - 5 : (x(i - 1) + here) / 2;
      const right = i === points.length - 1 ? here + 5 : (here + x(i + 1)) / 2;
      return { left, width: right - left };
    })
  );

  let hoveredIndex: number | null = $state(null);
  let hovered = $derived(hoveredIndex === null ? null : points[hoveredIndex]);

  // ---- Picking a span -------------------------------------------------------

  let chartEl = $state<HTMLDivElement | null>(null);
  /** The point a drag started on and the one it is over now. */
  let drag = $state<{ from: number; to: number } | null>(null);

  /** The point whose strip of the chart a pointer is in. */
  function indexAt(clientX: number): number {
    if (chartEl === null) return 0;
    const box = chartEl.getBoundingClientRect();
    const at = ((clientX - box.left) / box.width) * 100;
    for (let i = 0; i < columns.length; i++) {
      if (at < columns[i].left + columns[i].width) return i;
    }
    return columns.length - 1;
  }

  /** The points a range covers, as indexes. Null when it covers none of them. */
  function covered(span: TermRange | null): { first: number; last: number } | null {
    if (span === null) return null;
    let first = -1;
    let last = -1;
    points.forEach((point, i) => {
      if (point.term < span.from || point.term > span.to) return;
      if (first === -1) first = i;
      last = i;
    });
    return first === -1 ? null : { first, last };
  }

  // While dragging the band follows the pointer; otherwise it shows the range.
  let band = $derived(
    drag !== null
      ? { first: Math.min(drag.from, drag.to), last: Math.max(drag.from, drag.to) }
      : selectable
        ? covered(range)
        : null
  );

  function onPointerDown(event: PointerEvent) {
    if (!selectable || event.button !== 0) return;
    const i = indexAt(event.clientX);
    drag = { from: i, to: i };
    chartEl?.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent) {
    const i = indexAt(event.clientX);
    hoveredIndex = i;
    if (drag !== null) drag = { from: drag.from, to: i };
  }

  function onPointerUp() {
    if (drag === null) return;
    const picked = { from: points[Math.min(drag.from, drag.to)].term, to: points[Math.max(drag.from, drag.to)].term };
    drag = null;
    // Clicking the one term already picked lets go of it.
    range = range !== null && range.from === picked.from && range.to === picked.to ? null : picked;
  }

  /** The spans worth a shortcut, newest term backwards. */
  let shortcuts = $derived.by(() => {
    if (points.length < 2) return [];
    const last = points[points.length - 1].term;
    const twoYears = points.find((point) => when(point.term) > when(last) - 2)?.term ?? last;
    return [
      { label: 'Last term', range: { from: last, to: last } as TermRange | null },
      ...(twoYears !== last && twoYears !== points[0].term
        ? [{ label: 'Last 2 years', range: { from: twoYears, to: last } as TermRange | null }]
        : []),
      { label: 'All time', range: null as TermRange | null },
    ];
  });

  function sameRange(a: TermRange | null, b: TermRange | null): boolean {
    return a === null || b === null ? a === b : a.from === b.from && a.to === b.to;
  }

  function onKeydown(event: KeyboardEvent) {
    if (selectable && (event.key === 'Enter' || event.key === ' ') && hoveredIndex !== null) {
      event.preventDefault();
      const term = points[hoveredIndex].term;
      range = range !== null && range.from === term && range.to === term ? null : { from: term, to: term };
      return;
    }
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const step = event.key === 'ArrowRight' ? 1 : -1;
      const start = hoveredIndex ?? (step === 1 ? -1 : points.length);
      hoveredIndex = Math.min(points.length - 1, Math.max(0, start + step));
    } else if (event.key === 'Escape') {
      hoveredIndex = null;
    }
  }
</script>

{#if points.length > 1}
  <div class="-ml-2 flex flex-row gap-3">
    <div class="text-text-secondary relative {chartHeight} w-9 shrink-0 text-sm">
      {#each Y_TICKS as tick (tick)}
        {#if !tickHidden(tick)}
          <span style="top: {y(tick)}%" class="absolute right-0 -translate-y-1/2">{tick.toFixed(1)}</span>
        {/if}
      {/each}
      {#if average !== null}
        <span style="top: {y(average)}%" class="text-orange absolute right-0 -translate-y-1/2 font-semibold">
          {average.toFixed(2)}
        </span>
      {/if}
    </div>

    <!-- Hover columns for each point: Clip the absolute hover elements to prevent them from causing overflow-x. -->
    <div class="-mx-2 -mt-2 flex min-w-0 flex-1 flex-col gap-2 overflow-x-hidden px-4 pt-2">
      <div
        bind:this={chartEl}
        class="focus-visible:ring-orange relative {chartHeight} rounded-sm focus:outline-none focus-visible:ring-2"
        role="slider"
        aria-label={selectable
          ? 'Average GPA by term. Use the arrow keys to read each term, and Enter to show only that term.'
          : 'Average GPA by term. Use the arrow keys to read each term.'}
        aria-valuemin={0}
        aria-valuemax={points.length - 1}
        aria-valuenow={hoveredIndex ?? points.length - 1}
        aria-valuetext={hovered
          ? `${formatSemester(hovered.term)}: ${hovered.gpa.toFixed(2)} GPA, ${hovered.graded} graded`
          : `${formatSemester(points[0].term)} to ${formatSemester(points[points.length - 1].term)}`}
        tabindex="0"
        onkeydown={onKeydown}
        onblur={() => (hoveredIndex = null)}
        onmouseleave={() => (hoveredIndex = null)}
        onpointerdown={onPointerDown}
        onpointermove={onPointerMove}
        onpointerup={onPointerUp}
        onpointercancel={() => (drag = null)}
        style:touch-action={selectable ? 'pan-y' : undefined}
      >
        {#if band !== null}
          <!-- The span picked: a faint neutral tint between two thin rules. The
               orange is left to the points inside it and the average line, from the left
               edge of its first term's strip to the right edge of its last. -->
          {@const left = Math.max(-3, columns[band.first].left)}
          {@const right = Math.min(103, columns[band.last].left + columns[band.last].width)}
          <div
            style="left: {left}%; width: {right - left}%"
            class="bg-text-primary/6 border-text-primary/25 pointer-events-none absolute inset-y-0 border-x"
            aria-hidden="true"
          ></div>
        {/if}

        {#each Y_TICKS as tick (tick)}
          <div style="top: {y(tick)}%" class="bg-outline absolute inset-x-0 h-px opacity-60"></div>
        {/each}

        {#if average !== null}
          <div
            style="top: {y(average)}%"
            class="border-orange absolute inset-x-0 -translate-y-1/2 border-t-2 border-dashed"
            aria-hidden="true"
          ></div>
        {/if}

        {#if hoveredIndex !== null}
          <div style="left: {x(hoveredIndex)}%" class="bg-outline absolute inset-y-0 w-px"></div>
        {/if}

        <svg viewBox="0 0 100 100" preserveAspectRatio="none" class="absolute inset-0 h-full w-full overflow-visible">
          <polyline
            points={linePoints}
            fill="none"
            class="stroke-text-secondary"
            stroke-width="2"
            stroke-linejoin="round"
            stroke-linecap="round"
            vector-effect="non-scaling-stroke"
          />
        </svg>

        {#each points as point, i (point.term)}
          <div
            style="left: {x(i)}%; top: {y(point.gpa)}%"
            class="border-bg-primary absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-all duration-150"
            class:bg-orange={hoveredIndex === i || (band !== null && i >= band.first && i <= band.last)}
            class:bg-text-secondary={hoveredIndex !== i && !(band !== null && i >= band.first && i <= band.last)}
            class:h-3.5={hoveredIndex === i}
            class:w-3.5={hoveredIndex === i}
            class:h-2.5={hoveredIndex !== i}
            class:w-2.5={hoveredIndex !== i}
          ></div>
        {/each}

        <!-- Full-height hover columns, so sweeping across reads every term. -->
        {#each points as point, i (point.term)}
          <div
            style="left: {columns[i].left}%; width: {columns[i].width}%"
            class={['absolute inset-y-0', selectable ? 'cursor-pointer' : 'cursor-crosshair']}
            role="presentation"
            onmouseenter={() => (hoveredIndex = i)}
          ></div>
        {/each}

        {#if hovered && hoveredIndex !== null}
          {@const hx = x(hoveredIndex)}
          {@const hy = y(hovered.gpa)}
          <!-- Above the point only where the whole label fits above it: the chart
               is clipped at its top edge, and on the short chart a label over a
               point in the upper half lost its first line. -->
          {@const below = hy < (compact ? 60 : 40)}
          <div
            style="left: {hx}%; top: {hy}%; transform: translate({hx < 15 ? '0%' : hx > 85 ? '-100%' : '-50%'}, {below
              ? '1rem'
              : 'calc(-100% - 1rem)'})"
            class="border-outline bg-bg-primary pointer-events-none absolute z-10 flex flex-col whitespace-nowrap rounded-lg border px-3 py-2 shadow-md"
          >
            <span class="font-semibold">{formatSemester(hovered.term)}</span>
            <span>{hovered.gpa.toFixed(2)} GPA · {hovered.graded.toLocaleString()} graded</span>
          </div>
        {/if}
      </div>

      <div class="text-text-secondary relative h-5 text-sm">
        {#each yearTicks as tick (tick.year)}
          <span style="left: {tick.x}%" class="absolute -translate-x-1/2">{tick.year}</span>
        {/each}
      </div>
    </div>
  </div>

  {#if selectable && shortcuts.length > 0}
    <!-- The same thing as dragging, for a phone and for anyone who has not
         found that the chart can be dragged. -->
    <div class="text-text-secondary mt-1 flex flex-row flex-wrap items-center gap-x-3 text-sm">
      {#each shortcuts as shortcut (shortcut.label)}
        {@const active = sameRange(range, shortcut.range)}
        <button
          type="button"
          class={active ? 'text-text-primary font-semibold' : 'hover:text-orange hover:underline'}
          aria-pressed={active}
          onclick={() => (range = shortcut.range)}
        >
          {shortcut.label}
        </button>
      {/each}
    </div>
  {/if}

  <!-- The chart conveys shape; this conveys the numbers.
       Hidden through a wrapper, not on the table itself: a table ignores the
       1px height `sr-only` sets, so it kept its full height out of sight and
       added that much empty scrolling under the chart. -->
  <div class="sr-only">
    <table>
      <thead>
        <tr><th scope="col">Term</th><th scope="col">Average GPA</th><th scope="col">Graded students</th></tr>
      </thead>
      <tbody>
        {#each points as point (point.term)}
          <tr>
            <td>{formatSemester(point.term)}</td>
            <td>{point.gpa.toFixed(2)}</td>
            <td>{point.graded}</td>
          </tr>
        {/each}
      </tbody>
      {#if average !== null}
        <tfoot>
          <tr><th scope="row">Average</th><td>{average.toFixed(2)}</td><td></td></tr>
        </tfoot>
      {/if}
    </table>
  </div>
{:else}
  <p class="text-text-secondary">Not enough terms with grade data to show a trend.</p>
{/if}
