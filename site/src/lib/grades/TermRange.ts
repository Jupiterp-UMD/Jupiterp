/**
 * This file is part of Jupiterp. For terms of use, please see the file
 * called LICENSE at the top level of the Jupiterp source tree (online at
 * https://github.com/atcupps/Jupiterp/LICENSE).
 * Copyright (C) 2026 Andrew Cupps
 *
 * @fileoverview Grade figures narrowed to a span of terms.
 *
 * A course or professor page shows grades across every term on file. Picking a
 * span on the trend chart narrows the distribution, the headline GPA and the
 * comparison against other professors to the terms inside it. All of that is
 * summing rows the page already holds, one per term, so a selection costs no
 * request and follows the pointer as it drags.
 */

import { courseInstructorTermGrades, courseTermGradeSummary } from '../api/JupiterpApi';
import {
  calculateGpaWithoutActiveProf,
  formatSemester,
  hasEnoughForGpa,
  mergeDistributions,
  toDistribution,
  type GradeDistribution,
} from '../course-planner/Grades';
import type { ProfessorGpa } from '../professor/Comparison';
import type { ProfessorTerm } from '../professor/ProfessorData';

/** A span of terms, both ends included, as `YYYYMM` codes. */
export interface TermRange {
  from: number;
  to: number;
}

export function inRange(term: number, range: TermRange | null): boolean {
  return range === null || (term >= range.from && term <= range.to);
}

/** "Fall 2024", or "Fall 2024 – Spring 2026". */
export function formatRange(range: TermRange): string {
  return range.from === range.to
    ? formatSemester(range.from)
    : `${formatSemester(range.from)} – ${formatSemester(range.to)}`;
}

/**
 * The distribution across the terms inside a range. Null when none of them
 * carries one, which is also what a term loaded without letter grades gives.
 */
export function sumTerms(terms: ProfessorTerm[], range: TermRange | null): GradeDistribution | null {
  let sum: GradeDistribution | null = null;
  for (const term of terms) {
    if (term.distribution === undefined || !inRange(term.term, range)) continue;
    sum = sum === null ? term.distribution : mergeDistributions(sum, term.distribution);
  }
  return sum;
}

/** One professor's terms in a course, oldest first. */
export interface ProfessorTerms {
  slug: string;
  name: string;
  terms: ProfessorTerm[];
}

const cache = new Map<string, Promise<Map<string, ProfessorTerms>>>();

/**
 * Every professor's term-by-term grades in one course, by slug. Kept for the
 * life of the page: a course's history does not change while it is open.
 */
export function professorTermsOfCourse(courseCode: string): Promise<Map<string, ProfessorTerms>> {
  let pending = cache.get(courseCode);
  if (pending === undefined) {
    pending = courseInstructorTermGrades(courseCode).then((rows) => {
      const bySlug = new Map<string, ProfessorTerms>();
      for (const row of rows) {
        let entry = bySlug.get(row.instructor_slug);
        if (entry === undefined) {
          entry = { slug: row.instructor_slug, name: row.instructor, terms: [] };
          bySlug.set(row.instructor_slug, entry);
        }
        entry.terms.push({
          term: row.term,
          gpa: row.gpa === null ? null : Number(row.gpa),
          graded: row.graded,
          courseCount: 1,
          distribution: toDistribution(row),
        });
      }
      for (const entry of bySlug.values()) entry.terms.sort((a, b) => a.term - b.term);
      return bySlug;
    });
    // A failure is not kept, so the next selection tries again.
    pending.catch(() => cache.delete(courseCode));
    cache.set(courseCode, pending);
  }
  return pending;
}

const courseCache = new Map<string, Promise<ProfessorTerm[]>>();

/**
 * A whole course's grades term by term, every section counted, including the
 * ones no instructor is attributed to. What a professor is compared against.
 */
export function termsOfCourse(courseCode: string): Promise<ProfessorTerm[]> {
  let pending = courseCache.get(courseCode);
  if (pending === undefined) {
    pending = courseTermGradeSummary(courseCode).then((page) =>
      page.data.map((row) => ({
        term: row.term,
        gpa: row.gpa === null ? null : Number(row.gpa),
        graded: row.graded,
        courseCount: 1,
        distribution: toDistribution(row),
      }))
    );
    pending.catch(() => courseCache.delete(courseCode));
    courseCache.set(courseCode, pending);
  }
  return pending;
}

/** What the GPA scale compares a professor against. */
export interface RangeComparison {
  /** The course's GPA over the range without the professor's own sections. */
  courseGpa: number | null;
  /** Everyone else who taught it in the range, with enough students to say. */
  others: ProfessorGpa[];
}

/**
 * The comparison the GPA scale draws, over a range: the same two figures it
 * shows for all time, from the same rule for who has enough students, counting
 * only the terms inside the range. A professor who did not teach the course in
 * it is not on the scale at all.
 */
export function comparisonInRange(
  courseTerms: ProfessorTerm[],
  professors: Map<string, ProfessorTerms>,
  slug: string,
  range: TermRange
): RangeComparison {
  const others: ProfessorGpa[] = [];
  for (const professor of professors.values()) {
    if (professor.slug === slug) continue;
    const distribution = sumTerms(professor.terms, range);
    if (distribution !== null && hasEnoughForGpa(distribution)) {
      others.push({ slug: professor.slug, name: professor.name, gpa: distribution.gpa });
    }
  }
  return {
    courseGpa: calculateGpaWithoutActiveProf(
      sumTerms(courseTerms, range),
      sumTerms(professors.get(slug)?.terms ?? [], range)
    ),
    others,
  };
}
