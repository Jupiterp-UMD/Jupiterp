/**
 * This file is part of Jupiterp. See LICENSE at the repository root.
 * Verifies the minimum sample size for comparison grade distributions.
 */
import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, expect, test, vi } from 'vitest';

vi.mock('../../lib/client', () => ({ client: {} }));
import ComparisonDistribution from './ComparisonDistribution.svelte';
import { toDistribution } from '../../lib/course-planner/Grades';
import type { GradeSummary } from '../../lib/api/types';
import type { ComparisonProfessor } from '../../lib/professor/Comparison';

afterEach(cleanup);

function professor(name: string, graded: number): ComparisonProfessor {
  return {
    slug: name,
    name,
    current: false,
    distribution: toDistribution({ a: graded, graded, gpa: 4 } as GradeSummary),
  };
}

test('hides distributions below 20 while keeping a distribution with exactly 20', () => {
  render(ComparisonDistribution, { professors: [professor('Small sample', 19), professor('Enough students', 20)] });
  expect(screen.queryByRole('img', { name: /^Small sample,/ })).toBeNull();
  expect(screen.getByText('Grade distribution requires at least 20 graded students.')).toBeTruthy();
  expect(screen.getAllByRole('img', { name: /^Enough students,/ })).toHaveLength(6);
  const bar = screen.getByRole('img', { name: 'Enough students, A: 100.0%' });
  expect(bar.children[1]?.getAttribute('style')).toContain('rgb(56, 189, 248)');
});

test('does not render an empty chart when every sample is below 20', () => {
  render(ComparisonDistribution, { professors: [professor('Small sample', 7)] });
  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.getByText('Grade distribution requires at least 20 graded students.')).toBeTruthy();
  expect(screen.queryByText('A')).toBeNull();
});
