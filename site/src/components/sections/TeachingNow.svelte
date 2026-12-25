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
  import { ArrowUpRightFromSquareOutline } from '#lib/icons';
  import { TERM_NAME } from '#lib/term';
  import { openSeats, sectionsOfInstructor, type CourseSections } from '../../lib/sections/CurrentSections';
  import SectionChips from './SectionChips.svelte';

  interface Props {
    slug: string;
    /** Courses to look in: the ones this professor is known to teach lately. */
    courseCodes: string[];
    /** The course the page is scoped to. A plain click on a course sets it. */
    selected?: string | null;
    /** Courses the page can be scoped to. The rest stay links to their page. */
    selectable?: Set<string>;
  }

  let { slug, courseCodes, selected = $bindable(null), selectable = new Set() }: Props = $props();

  // As on a course page's list of professors: a plain click scopes this page,
  // and a modifier-click is left alone to open the course's page in a new tab.
  function pick(event: MouseEvent, code: string) {
    if (!selectable.has(code) || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    selected = selected === code ? null : code;
  }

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
        {@const code = entry.course.courseCode}
        {@const picked = selected === code}
        <li class={['-mx-2 flex flex-col gap-1.5 rounded-sm px-2 py-3', picked && 'bg-orange/15']}>
          <div class="flex flex-row items-baseline justify-between gap-x-4">
            <span class="min-w-0 pr-5">
              <a
                href={resolve('/course/[code]', { code })}
                class={['hover:underline', picked ? 'text-orange' : 'hover:text-orange']}
                aria-current={picked ? 'true' : undefined}
                title={!selectable.has(code)
                  ? undefined
                  : picked
                    ? 'Show all courses'
                    : `Show only ${code} grades and reviews`}
                onclick={(event) => pick(event, code)}
              >
                <span class="font-semibold">{code}</span>
                <span class={picked ? '' : 'text-text-secondary'}>{entry.course.name}</span>
              </a><!-- The page itself, one click away: the name beside it selects instead.
                   Its negative margin gives it no width of its own, so it never wraps onto
     a line alone; the padding on the wrapper keeps the room for it. --><a
                href={resolve('/course/[code]', { code })}
                target="_blank"
                rel="noopener"
                class="text-text-secondary/60 hover:text-orange -mr-4.5 ml-1.5 inline-block align-baseline"
                title={`Open the ${code} page`}
              >
                <ArrowUpRightFromSquareOutline class="h-3 w-3" aria-hidden="true" />
                <span class="sr-only">{`Open the ${code} page`} (opens in a new tab)</span>
              </a>
            </span>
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
