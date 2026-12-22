/**
 * This file is part of Jupiterp. For terms of use, please see the file
 * called LICENSE at the top level of the Jupiterp source tree (online at
 * https://github.com/atcupps/Jupiterp/LICENSE).
 * Copyright (C) 2026 Andrew Cupps
 *
 * @fileoverview Loading and shaping for a course page.
 *
 * The counterpart of `lib/professor/ProfessorData`: one data object, loaded
 * once, that `CoursePanel` renders.
 */

import {
  courseGradeSummary,
  courseDetails,
  courseInfo,
  courseInstructorGradeSummary,
  courseInstructorRatings,
  courseTermGradeSummary,
  courseTermInstructors,
  instructorsBySlugs,
} from '../api/JupiterpApi';
import type { CourseInfo, CourseInstructorRating, CourseTermInstructor, InstructorFull } from '../api/types';
import { ratingBreakdown } from '../professor/Rating';
import { toDistribution, type GradeDistribution } from '../course-planner/Grades';
import type { ProfessorTerm } from '../professor/ProfessorData';
import { courseRating, type CourseRating } from './CourseRating';

type Fetch = typeof globalThis.fetch;

export const PROFESSOR_PARAM = 'professor';

/** A course code as it appears in a URL or a database row. */
export const COURSE_CODE = /^[A-Z]{4}[0-9]{3}[A-Z]{0,2}$/;

/** One professor who has taught the course, with everything known of them in it. */
export interface CourseProfessor {
  slug: string;
  name: string;
  /** Their grades in this course. Null when none are attributed to them. */
  distribution: GradeDistribution | null;
  /**
   * Their rating and how many reviews it rests on, across every course: the
   * same two numbers their own page shows. A professor's rating is about the
   * professor, so it does not change with the course it is shown beside.
   */
  rating: number | null;
  reviewCount: number;
  /** How many of those reviews name this course. */
  courseReviewCount: number;
  /** The newest and oldest terms they are known to have taught it. */
  lastTerm: number | null;
  firstTerm: number | null;
  /** Whether they teach it in a term that has no grades yet. */
  current: boolean;
}

/** One professor in one term. */
export interface TermProfessor {
  slug: string;
  name: string;
  /** Their GPA in the course that term. Null before grades exist. */
  gpa: number | null;
  graded: number | null;
}

export interface CourseTermGroup {
  term: number;
  /** False for the term being registered for and the one in session. */
  hasGrades: boolean;
  professors: TermProfessor[];
}

export interface CourseData {
  code: string;
  /**
   * This term's catalog entry, or failing that the details last scraped for
   * the course. Null when it was never scraped, which can still have grades.
   */
  info: CourseInfo | null;
  /** Whether the course is in this term's catalog. */
  offered: boolean;
  /** The newest term it was scraped in, when it is not offered now. */
  lastOffered: number | null;
  /** Across every section. Null when there is no grade data for the course. */
  overall: GradeDistribution | null;
  /** One entry per term, oldest first, for the trend chart. */
  terms: ProfessorTerm[];
  professors: CourseProfessor[];
  /** Who taught it each term, newest term first. */
  termGroups: CourseTermGroup[];
  rating: CourseRating;
  /** Whether any of the reviews behind the rating came from PlanetTerp. */
  hasPlanetterpReviews: boolean;
}

/**
 * Load everything a course page shows.
 *
 * Returns null when nothing at all is known of the code -- no catalog entry,
 * no grades, nobody recorded as teaching it -- which the route turns into a
 * 404. A course missing only some of those still has a page: one retired from
 * the catalog keeps its grade history, and a new one has a description and
 * instructors before it has a single grade.
 */
export async function loadCourse(code: string, fetchFn?: Fetch): Promise<CourseData | null> {
  if (!COURSE_CODE.test(code)) {
    return null;
  }

  const [current, kept, overallPage, termPage, instructorPage, termInstructors, ratings] = await Promise.all([
    courseInfo(code, fetchFn),
    // Not fatal, for the reason below: without it a course outside this term's
    // catalog has no title or description, as before the endpoint existed.
    courseDetails(code, fetchFn).catch(() => null),
    courseGradeSummary({ courseCodes: code, limit: 1 }, fetchFn),
    courseTermGradeSummary(code, fetchFn),
    courseInstructorGradeSummary({ courseCodes: code, sortBy: 'graded.desc' }, fetchFn),
    // Neither is fatal. Both endpoints arrived with the course pages, and a
    // page with grades and a description is worth more than an error while an
    // API without them is still deployed.
    courseTermInstructors(code, fetchFn).catch(() => [] as CourseTermInstructor[]),
    courseInstructorRatings(code, fetchFn).catch(() => [] as CourseInstructorRating[]),
  ]);

  const info: CourseInfo | null = current ?? kept;
  const overallRow = overallPage.data[0] ?? null;
  if (info === null && overallRow === null && termInstructors.length === 0) {
    return null;
  }

  const termsWithGrades = new Set(termPage.data.map((row) => row.term));
  const termGroups = groupByTerm(termInstructors, termsWithGrades);
  const professors = mergeProfessors(
    instructorPage.data.map((row) => ({
      slug: row.instructor_slug,
      name: row.instructor,
      distribution: toDistribution(row),
    })),
    termGroups,
    ratings
  );

  // Every professor's own rating, as their page shows it. A second round trip,
  // because who taught the course is not known until the first returns. Never
  // fatal: without it the reviewed professors keep the figures set above.
  const instructors = await instructorsBySlugs(
    professors.map((professor) => professor.slug),
    fetchFn
  ).catch(() => [] as InstructorFull[]);
  const bySlug = new Map(professors.map((professor) => [professor.slug, professor]));
  for (const instructor of instructors) {
    const professor = bySlug.get(instructor.slug);
    if (professor === undefined) continue;
    const breakdown = ratingBreakdown(instructor);
    professor.rating = breakdown.display;
    professor.reviewCount = breakdown.count;
  }

  const lastTaught = new Map<string, number>();
  for (const professor of professors) {
    if (professor.lastTerm !== null) lastTaught.set(professor.slug, professor.lastTerm);
  }

  return {
    code,
    info,
    offered: current !== null,
    lastOffered: current === null ? (kept?.last_term ?? null) : null,
    overall: overallRow === null ? null : toDistribution(overallRow),
    terms: termPage.data.map((row) => ({
      term: row.term,
      gpa: row.gpa === null ? null : Number(row.gpa),
      graded: row.graded,
      courseCount: 1,
      distribution: toDistribution(row),
    })),
    professors,
    termGroups,
    rating: courseRating(
      ratings.map((row) => ({ slug: row.instructor_slug, rating: Number(row.rating), reviewCount: row.review_count })),
      lastTaught,
      termGroups[0]?.term ?? null
    ),
    hasPlanetterpReviews: ratings.some((row) => row.review_count > row.jupiterp_review_count),
  };
}

/** Rows of (term, instructor), newest term first, into one group per term. */
export function groupByTerm(rows: CourseTermInstructor[], termsWithGrades: ReadonlySet<number>): CourseTermGroup[] {
  const groups = new Map<number, CourseTermGroup>();
  for (const row of rows) {
    let group = groups.get(row.term);
    if (group === undefined) {
      group = { term: row.term, hasGrades: termsWithGrades.has(row.term), professors: [] };
      groups.set(row.term, group);
    }
    group.professors.push({
      slug: row.instructor_slug,
      name: row.instructor,
      gpa: row.gpa === null ? null : Number(row.gpa),
      graded: row.graded,
    });
  }
  return [...groups.values()].sort((a, b) => b.term - a.term);
}

/**
 * One entry per professor, from the three places a professor can show up:
 * the course's grade data, its term-by-term history, and its reviews.
 *
 * Ordered for the page's professor menu: whoever teaches it now first, then
 * by how recently they last did, then by how many students that rests on.
 */
export function mergeProfessors(
  graded: { slug: string; name: string; distribution: GradeDistribution }[],
  termGroups: CourseTermGroup[],
  ratings: CourseInstructorRating[]
): CourseProfessor[] {
  const bySlug = new Map<string, CourseProfessor>();
  const entry = (slug: string, name: string): CourseProfessor => {
    let professor = bySlug.get(slug);
    if (professor === undefined) {
      professor = {
        slug,
        name,
        distribution: null,
        rating: null,
        reviewCount: 0,
        courseReviewCount: 0,
        lastTerm: null,
        firstTerm: null,
        current: false,
      };
      bySlug.set(slug, professor);
    }
    return professor;
  };

  for (const row of graded) {
    const professor = entry(row.slug, row.name);
    professor.distribution = row.distribution;
    professor.firstTerm = row.distribution.firstTerm;
    professor.lastTerm = row.distribution.lastTerm;
  }

  for (const group of termGroups) {
    for (const row of group.professors) {
      const professor = entry(row.slug, row.name);
      professor.lastTerm = Math.max(professor.lastTerm ?? group.term, group.term);
      professor.firstTerm = Math.min(professor.firstTerm ?? group.term, group.term);
      if (!group.hasGrades) professor.current = true;
    }
  }

  for (const row of ratings) {
    // Reviewed in the course but in none of its recorded terms: kept out of
    // the professor list, which is about who taught it, but still counted in
    // the course's rating by `courseRating`.
    const professor = bySlug.get(row.instructor_slug);
    if (professor === undefined) continue;
    professor.courseReviewCount = row.review_count;
    // Stands in until the instructor records arrive, and if they never do.
    professor.rating = row.overall_rating === null ? null : Number(row.overall_rating);
    professor.reviewCount = row.overall_review_count;
  }

  return [...bySlug.values()].sort(
    (a, b) =>
      Number(b.current) - Number(a.current) ||
      (b.lastTerm ?? 0) - (a.lastTerm ?? 0) ||
      (b.distribution?.graded ?? 0) - (a.distribution?.graded ?? 0) ||
      a.name.localeCompare(b.name)
  );
}
