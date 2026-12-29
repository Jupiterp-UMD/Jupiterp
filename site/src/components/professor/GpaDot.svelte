<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).
Copyright (C) 2026 Andrew Cupps

-->
<script lang="ts">
  import { resolve } from '$app/paths';
  import { courseQuery } from '../../lib/professor/ProfessorData';
  import { PROFESSOR_COLORS, type ProfessorGpa } from '../../lib/professor/Comparison';

  interface Props {
    professor: ProfessorGpa;
    courseCode: string | null;
    position: number;
    scaleWidth: number;
    slot?: number;
  }

  let { professor, courseCode, position, scaleWidth, slot }: Props = $props();
  let width = $derived(Math.min(224, scaleWidth));
  let center = $derived((position / 100) * scaleWidth);
  let offset = $derived(Math.max(0, Math.min(scaleWidth - width, center - width / 2)) - center);
</script>

<a
  href="{resolve('/professor/[slug]', { slug: professor.slug })}{courseQuery(courseCode)}"
  data-sveltekit-preload-data="off"
  style:left={`${position}%`}
  class="group/dot focus-visible:outline-orange absolute top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full hover:z-20 focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-offset-2"
  class:size-4={slot === undefined}
  class:z-10={slot !== undefined}
  aria-label={`${professor.name}: ${professor.gpa.toFixed(2)} average GPA in ${courseCode}. View professor.`}
>
  {#if slot !== undefined}
    <span
      class="border-bg-primary grid size-[1.4rem] place-items-center rounded-full border-2 text-[0.7rem] font-bold"
      style:background={PROFESSOR_COLORS[slot].dot}
      style:color={PROFESSOR_COLORS[slot].text}
    >
      {slot + 1}
    </span>
  {:else}
    <span
      class="border-text-secondary bg-bg-secondary group-hover/dot:border-orange group-focus-visible/dot:border-orange h-3 w-3 rounded-full border-2"
    ></span>
  {/if}
  <span
    aria-hidden="true"
    style:left={`calc(50% + ${offset}px)`}
    style:width={`${width}px`}
    class="bg-text-primary text-bg-primary pointer-events-none invisible absolute bottom-full mb-2 rounded-lg px-3 py-2 text-center text-sm opacity-0 shadow-lg group-hover/dot:visible group-hover/dot:opacity-100 group-focus-visible/dot:visible group-focus-visible/dot:opacity-100"
  >
    <span class="block font-semibold">{professor.name}</span>
    <span class="block">{professor.gpa.toFixed(2)} average GPA</span>
  </span>
</a>
