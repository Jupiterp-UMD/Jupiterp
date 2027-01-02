<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).
Copyright (C) 2026 Andrew Cupps

The professor page's course control: a button that opens a panel listing every
course the professor teaches or has taught, each with its GPA and how many
students that rests on. Picking a row scopes the page to that course.

A panel rather than a plain select because the list is itself worth reading:
what they teach this term, and how they have graded in each course, answers
most of what a student opened the page for.
-->
<script lang="ts" module>
  export interface CourseRow {
    code: string;
    /** Shown in place of the code, where the rows are not courses. */
    label?: string;
    /** Null when too few students were graded to show one. */
    gpa: number | null;
    graded: number;
    /** The terms the grade data spans, already formatted. */
    range: string | null;
    /** Whether picking this row can scope the page. */
    selectable: boolean;
  }

  export interface CourseGroup {
    title: string;
    rows: CourseRow[];
  }
</script>

<script lang="ts">
  import { AngleDownOutline } from '#lib/icons';

  interface Props {
    groups: CourseGroup[];
    selected: string | null;
    /** The all-courses figures, shown on the row that clears the selection. */
    overallGpa: number | null;
    overallGraded: number;
    /** False when there is only one course to show, so nothing to choose between. */
    allowAll: boolean;
    id: string;
    /** What the rows are, for the row that clears the selection and the labels. */
    allLabel?: string;
    noun?: string;
  }

  let {
    groups,
    selected = $bindable(),
    overallGpa,
    overallGraded,
    allowAll,
    id,
    allLabel = 'All courses',
    noun = 'Courses',
  }: Props = $props();

  let selectedLabel = $derived.by(() => {
    if (selected === null) return null;
    for (const group of groups) {
      const row = group.rows.find((candidate) => candidate.code === selected);
      if (row !== undefined) return row.label ?? row.code;
    }
    return selected;
  });

  let open = $state(false);
  let root: HTMLDivElement | undefined = $state();
  let trigger: HTMLButtonElement | undefined = $state();

  function pick(code: string | null) {
    selected = code;
    open = false;
    trigger?.focus();
  }

  // Flat rows that run edge to edge, marked the way the site's other dropdowns
  // mark a choice: the selected one's name turns orange, and the row under the
  // pointer takes the hover fill. The panel's border is the only outline.
  const ROW = 'flex w-full flex-row items-center justify-between gap-3 px-4 py-1.5 text-left';
</script>

<svelte:window
  onpointerdown={(event) => {
    if (open && root && !root.contains(event.target as Node)) open = false;
  }}
  onkeydown={(event) => {
    if (event.key === 'Escape' && open) {
      open = false;
      trigger?.focus();
    }
  }}
/>

<div bind:this={root} class="relative">
  <button
    bind:this={trigger}
    type="button"
    aria-haspopup="true"
    aria-expanded={open}
    aria-controls={open ? id : undefined}
    onclick={() => (open = !open)}
    class="border-outline hover:border-orange flex h-8 w-32 flex-row items-center justify-between gap-2 rounded-lg border-2 px-3 font-semibold sm:w-56"
    class:border-orange={open}
  >
    <span class="min-w-0 truncate" class:text-orange={selected !== null}>
      {selectedLabel ?? (allowAll ? allLabel : noun)}
    </span>
    <AngleDownOutline class="h-4 w-4 shrink-0 transition-transform {open ? 'rotate-180' : ''}" aria-hidden="true" />
  </button>

  {#if open}
    <div
      {id}
      role="group"
      aria-label={noun}
      class="custom-scrollbar border-outline bg-bg-primary absolute left-0 top-full z-[55] mt-2 flex max-h-[min(30rem,calc(100svh-12rem))] w-96 max-w-[calc(100cqw-2rem)] flex-col overflow-y-auto rounded-xl border py-1.5 shadow-xl"
    >
      {#if allowAll}
        <button
          type="button"
          aria-pressed={selected === null}
          onclick={() => pick(null)}
          class={[ROW, 'hover:bg-hover']}
        >
          <span class="font-medium" class:text-orange={selected === null}>{allLabel}</span>
          {#if overallGpa !== null}
            <span class="text-text-secondary whitespace-nowrap text-sm">
              <span class="text-text-primary">{overallGpa.toFixed(2)} GPA</span>
              <span>({overallGraded.toLocaleString()})</span>
            </span>
          {/if}
        </button>
      {/if}

      {#each groups as group (group.title)}
        <h4 class="px-4 pb-1 pt-4 font-bold">{group.title}</h4>
        {#each group.rows as row (row.code)}
          {@const active = selected === row.code}
          <button
            type="button"
            disabled={!row.selectable}
            aria-pressed={row.selectable ? active : undefined}
            onclick={() => pick(active ? null : row.code)}
            class={[ROW, 'enabled:hover:bg-hover']}
          >
            <span class="flex min-w-0 flex-col">
              <span class="truncate font-medium" class:text-orange={active}>{row.label ?? row.code}</span>
              {#if row.range !== null}
                <span class="text-text-secondary truncate text-xs">{row.range}</span>
              {/if}
            </span>
            <span class="text-text-secondary whitespace-nowrap text-sm">
              {#if row.gpa !== null}
                <span class="text-text-primary">{row.gpa.toFixed(2)} GPA</span>
                <span>({row.graded.toLocaleString()})</span>
              {:else if row.graded > 0}
                Too few grades ({row.graded.toLocaleString()})
              {:else}
                No grades yet
              {/if}
            </span>
          </button>
        {/each}
      {/each}
    </div>
  {/if}
</div>
