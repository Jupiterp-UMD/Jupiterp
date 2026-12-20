/**
 * This file is part of Jupiterp. For terms of use, please see the file
 * called LICENSE at the top level of the Jupiterp source tree (online at
 * https://github.com/atcupps/Jupiterp/LICENSE).
 * Copyright (C) 2026 Andrew Cupps
 *
 * @fileoverview The rating a course page shows.
 */

import { describe, expect, test } from '@jest/globals';
import { courseRating, termToYears, UNKNOWN_RECENCY } from './CourseRating';

describe('termToYears', () => {
  test('spring is the start of the year and fall seven months in', () => {
    expect(termToYears(202701)).toBe(2027);
    expect(termToYears(202608)).toBeCloseTo(2026 + 7 / 12);
  });
});

describe('courseRating', () => {
  test('is null with nobody reviewed', () => {
    expect(courseRating([], new Map(), 202701)).toEqual({ value: null, count: 0, professors: 0 });
  });

  test('is one professor’s own average when they are the only one', () => {
    const rating = courseRating([{ slug: 'a', rating: 3.4, reviewCount: 7 }], new Map([['a', 202701]]), 202701);
    expect(rating.value).toBeCloseTo(3.4);
    expect(rating.count).toBe(7);
    expect(rating.professors).toBe(1);
  });

  test('caps a professor’s weight, so two hundred reviews do not drown out twelve', () => {
    const lastTaught = new Map([
      ['a', 202701],
      ['b', 202701],
    ]);
    const rating = courseRating(
      [
        { slug: 'a', rating: 2, reviewCount: 200 },
        { slug: 'b', rating: 4, reviewCount: 12 },
      ],
      lastTaught,
      202701
    );
    // Both are at the cap, so they count equally.
    expect(rating.value).toBeCloseTo(3);
    expect(rating.count).toBe(212);
  });

  test('counts a single review for less than several', () => {
    const lastTaught = new Map([
      ['a', 202701],
      ['b', 202701],
    ]);
    const rating = courseRating(
      [
        { slug: 'a', rating: 5, reviewCount: 1 },
        { slug: 'b', rating: 3, reviewCount: 9 },
      ],
      lastTaught,
      202701
    );
    expect(rating.value).toBeCloseTo(3.2);
  });

  test('halves a professor’s weight for every two years since they taught it', () => {
    const lastTaught = new Map([
      ['now', 202701],
      ['then', 202501],
    ]);
    const rating = courseRating(
      [
        { slug: 'now', rating: 4, reviewCount: 10 },
        { slug: 'then', rating: 1, reviewCount: 10 },
      ],
      lastTaught,
      202701
    );
    expect(rating.value).toBeCloseTo((4 * 1 + 1 * 0.5) / 1.5);
  });

  test('gives a professor in none of the known terms the unknown weight', () => {
    const rating = courseRating(
      [
        { slug: 'now', rating: 4, reviewCount: 10 },
        { slug: 'ghost', rating: 2, reviewCount: 10 },
      ],
      new Map([['now', 202701]]),
      202701
    );
    expect(rating.value).toBeCloseTo((4 + 2 * UNKNOWN_RECENCY) / (1 + UNKNOWN_RECENCY));
  });
});
