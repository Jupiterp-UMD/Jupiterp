/**
 * This file is part of Jupiterp. For terms of use, please see the file
 * called LICENSE at the top level of the Jupiterp source tree (online at
 * https://github.com/atcupps/Jupiterp/LICENSE).
 * Copyright (C) 2026 Andrew Cupps
 *
 * @fileoverview The sections being registered for, for the pages that are not
 * the planner: a course page lists them under each professor, a professor page
 * under each course, and either can put one on the reader's schedule.
 *
 * The schedule is the planner's, read and written through its own persistence
 * module, so a section added here is there the next time the planner opens.
 */

import type { Course, CourseBasic, Section } from '@jupiterp/jupiterp';
import type { ScheduleSelection } from '../../types';
import { client } from '../client';
import { firstAvailableColor } from '../course-planner/ColorSelector';
import { noDifferences } from '../course-planner/Schedule';
import { readStoredCurrentSchedule, saveCurrentSchedule } from '../course-planner/SchedulePersistence';

/** A course this term and the sections of it worth listing. */
export interface CourseSections {
  course: CourseBasic;
  sections: Section[];
}

function split(course: Course, keep: (section: Section) => boolean): CourseSections {
  const { sections, ...basic } = course;
  return {
    course: basic,
    sections: (sections ?? []).filter(keep).sort((a, b) => a.sectionCode.localeCompare(b.sectionCode)),
  };
}

async function load(codes: string[]): Promise<Course[]> {
  if (codes.length === 0) return [];
  const response = await client.coursesWithSections({ courseCodes: new Set(codes), limit: codes.length });
  if (!response.ok() || !response.data) {
    throw new Error(`Could not load sections: ${response.statusCode}`);
  }
  return response.data;
}

/** Every section of one course this term. Null when it is not offered. */
export async function sectionsOfCourse(courseCode: string): Promise<CourseSections | null> {
  const [course] = await load([courseCode]);
  return course === undefined ? null : split(course, () => true);
}

/**
 * The sections one instructor teaches this term, by course, out of the courses
 * given. Courses they turn out to have no section of are left out.
 */
export async function sectionsOfInstructor(slug: string, courseCodes: string[]): Promise<CourseSections[]> {
  const courses = await load(courseCodes);
  return courses
    .map((course) => split(course, (section) => taughtBy(section, slug)))
    .filter((entry) => entry.sections.length > 0)
    .sort((a, b) => a.course.courseCode.localeCompare(b.course.courseCode));
}

export function taughtBy(section: Section, slug: string): boolean {
  return section.instructorSlugs?.includes(slug) ?? false;
}

/** Open seats across a set of sections. */
export function openSeats(sections: Section[]): number {
  return sections.reduce((sum, section) => sum + section.openSeats, 0);
}

function same(selection: unknown, section: Section): boolean {
  const candidate = selection as Partial<ScheduleSelection>;
  return candidate.section?.courseCode === section.courseCode && candidate.section?.sectionCode === section.sectionCode;
}

/** `COURSE-SECTION` keys of every section on the reader's current schedule. */
export function scheduledSections(): Set<string> {
  const keys = new Set<string>();
  for (const selection of readStoredCurrentSchedule().selections) {
    if ('section' in selection) keys.add(sectionKey(selection.section));
  }
  return keys;
}

export function sectionKey(section: Pick<Section, 'courseCode' | 'sectionCode'>): string {
  return `${section.courseCode}-${section.sectionCode}`;
}

/** Put a section on the reader's current schedule. Returns the schedule's name. */
export function addToSchedule(course: CourseBasic, section: Section): string {
  const schedule = readStoredCurrentSchedule();
  if (!schedule.selections.some((selection) => same(selection, section))) {
    const selection: ScheduleSelection = {
      course,
      section,
      hover: false,
      differences: noDifferences(),
      colorNumber: firstAvailableColor(schedule.selections),
    };
    saveCurrentSchedule({ ...schedule, selections: [...schedule.selections, selection] });
  }
  return schedule.scheduleName;
}

export function removeFromSchedule(section: Section): void {
  const schedule = readStoredCurrentSchedule();
  saveCurrentSchedule({
    ...schedule,
    selections: schedule.selections.filter((selection) => !same(selection, section)),
  });
}
