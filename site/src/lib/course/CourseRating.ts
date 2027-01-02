/**
 * This file is part of Jupiterp. For terms of use, please see the file
 * called LICENSE at the top level of the Jupiterp source tree (online at
 * https://github.com/atcupps/Jupiterp/LICENSE).
 * Copyright (C) 2026 Andrew Cupps
 *
 * @fileoverview The rating a course page shows.
 *
 * A course has no reviews of its own: every review is of a professor, in a
 * course. So a course's rating is an average over the professors who have
 * taught it, of how each was rated in it.
 */

/** What this needs to know about one professor's reviews in the course. */
export interface RatedProfessor {
  slug: string;
  /** Their average across reviews naming this course. */
  rating: number;
  reviewCount: number;
}

export interface CourseRating {
  /** Null when nobody has been reviewed in this course. */
  value: number | null;
  /** Reviews behind it, across every professor. */
  count: number;
  /** How many professors those reviews are spread over. */
  professors: number;
}

/**
 * Past this many reviews a professor's weight stops growing.
 *
 * Without a cap, one long-serving professor with two hundred reviews is the
 * course's rating and the three people teaching it now are a rounding error.
 * Without any weighting by count, a single five-star review of an adjunct
 * counts as much as sixty reviews of the person who usually teaches it.
 */
export const REVIEW_CAP = 10;

/**
 * How fast a professor who has stopped teaching the course fades from its
 * rating: their weight halves for every this many years since they last did.
 */
export const HALF_LIFE_YEARS = 2;

/**
 * The weight of a professor reviewed in the course who appears in none of its
 * known terms -- usually someone who taught it before the grade data begins.
 * The same as having last taught it two half-lives ago.
 */
export const UNKNOWN_RECENCY = 0.25;

/** A term code as a point in time: 202608 is 2026 and seven twelfths. */
export function termToYears(term: number): number {
  return Math.floor(term / 100) + ((term % 100) - 1) / 12;
}

/**
 * The course's rating: each professor's average in the course, weighted by
 * how many reviews it rests on (up to `REVIEW_CAP`) and by how recently they
 * taught it.
 *
 * @param lastTaught The newest term each professor taught the course, by slug.
 * @param newestTerm The newest term anyone did, which recency is measured from.
 */
export function courseRating(
  professors: RatedProfessor[],
  lastTaught: ReadonlyMap<string, number>,
  newestTerm: number | null
): CourseRating {
  let weighted = 0;
  let weight = 0;
  let count = 0;

  for (const professor of professors) {
    if (professor.reviewCount <= 0) continue;
    const term = lastTaught.get(professor.slug);
    const recency =
      term === undefined || newestTerm === null
        ? UNKNOWN_RECENCY
        : 0.5 ** (Math.max(0, termToYears(newestTerm) - termToYears(term)) / HALF_LIFE_YEARS);
    const w = Math.min(professor.reviewCount, REVIEW_CAP) * recency;
    weighted += professor.rating * w;
    weight += w;
    count += professor.reviewCount;
  }

  return {
    value: weight === 0 ? null : weighted / weight,
    count,
    professors: professors.filter((professor) => professor.reviewCount > 0).length,
  };
}
