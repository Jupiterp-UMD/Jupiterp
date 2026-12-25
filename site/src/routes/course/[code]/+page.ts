/**
 * This file is part of Jupiterp. For terms of use, please see the file
 * called LICENSE at the top level of the Jupiterp source tree (online at
 * https://github.com/atcupps/Jupiterp/LICENSE).
 * Copyright (C) 2026 Andrew Cupps
 *
 * @fileoverview Server-side load for a course page.
 */

import { error, redirect } from '@sveltejs/kit';
import { loadCourse } from '../../../lib/course/CourseData';
import type { PageLoad } from './$types';

// Server-rendered and not prerendered, for the reasons given on the professor
// page: these are pages people search for, and there are thousands of them.
export const ssr = true;
export const prerender = false;

export const load: PageLoad = async ({ params, fetch, url }) => {
  // One address per course, so `/course/cmsc330` and `/course/CMSC330` are not
  // two pages to a search engine.
  const code = params.code.toUpperCase();
  if (code !== params.code) {
    redirect(308, `/course/${encodeURIComponent(code)}${url.search}`);
  }

  const data = await loadCourse(code, fetch);
  if (data === null) {
    error(404, `No course found at "${params.code}"`);
  }

  return { course: data };
};
