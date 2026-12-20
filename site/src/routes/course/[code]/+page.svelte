<!--
This file is part of Jupiterp. For terms of use, please see the file
called LICENSE at the top level of the Jupiterp source tree (online at
https://github.com/atcupps/Jupiterp/LICENSE).
Copyright (C) 2026 Andrew Cupps

A thin wrapper: metadata, chrome, and CoursePanel.
-->
<script lang="ts">
  import CoursePanel from '../../../components/course/CoursePanel.svelte';
  import { PROFESSOR_PARAM } from '../../../lib/course/CourseData';
  import { hasEnoughForGpa } from '../../../lib/course-planner/Grades';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import type { PageData } from './$types';
  import { AngleDownOutline } from 'flowbite-svelte-icons';

  function syncProfessorParam(slug: string | null) {
    const url = new URL(page.url);
    if (slug === null) {
      url.searchParams.delete(PROFESSOR_PARAM);
    } else {
      url.searchParams.set(PROFESSOR_PARAM, slug);
    }

    if (url.href === page.url.href) return;
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    void goto(url, { replaceState: true, keepFocus: true, noScroll: true });
  }

  interface Props {
    data: PageData;
  }

  let { data }: Props = $props();

  let course = $derived(data.course);
  let heading = $derived(course.info === null ? course.code : `${course.code}: ${course.info.name}`);
  let title = $derived(`${heading} - UMD Grades and Reviews | Jupiterp`);

  let description = $derived.by(() => {
    const parts: string[] = [];
    const overall = course.overall;
    if (overall !== null && hasEnoughForGpa(overall) && overall.gpa !== null) {
      parts.push(`average GPA ${overall.gpa.toFixed(2)} across ${overall.graded.toLocaleString()} graded students`);
    }
    if (course.professors.length > 0) {
      parts.push(`${course.professors.length} ${course.professors.length === 1 ? 'professor' : 'professors'}`);
    }
    if (course.rating.value !== null) {
      parts.push(`rated ${course.rating.value.toFixed(1)} out of 5`);
    }
    return parts.length > 0
      ? `${heading} at the University of Maryland: ${parts.join(', ')}.`
      : `Grade distributions, professors and reviews for ${heading} at the University of Maryland.`;
  });
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />

  <meta property="og:type" content="website" />
  <meta property="og:title" content="{heading} | Jupiterp" />
  <meta property="og:description" content={description} />
  <meta name="twitter:card" content="summary" />
  <meta name="twitter:title" content="{heading} | Jupiterp" />
  <meta name="twitter:description" content={description} />
</svelte:head>

<!-- The same scrolling shell as the professor page; see the note there. -->
<main
  class="course-page custom-scrollbar @container *:max-w-300 fixed inset-x-0 bottom-0 top-12 overflow-y-auto py-6 *:mx-auto *:px-4"
>
  <nav class="pb-4">
    <a
      href={resolve('/')}
      class="text-orange hover:text-light-orange -mx-4 inline-flex flex-row items-center rounded-lg px-4 py-1.5 font-medium"
    >
      <AngleDownOutline class="-ml-0.75 mr-1 h-4 w-4 rotate-90" />
      Course Planner
    </a>
  </nav>

  {#key course.code}
    <CoursePanel
      data={course}
      initialProfessor={page.url.searchParams.get(PROFESSOR_PARAM)}
      onProfessorChange={syncProfessorParam}
    />
  {/key}
</main>

<style>
  :global(html:has(.course-page)) {
    min-width: 320px;
  }
</style>
