/**
 * This file is part of Jupiterp. For terms of use, please see the file
 * called LICENSE at the top level of the Jupiterp source tree (online at
 * https://github.com/atcupps/Jupiterp/LICENSE).
 */

import { render, fireEvent, screen, cleanup } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  AddCustomEventStore,
  CurrentScheduleStore,
  NonselectedScheduleStore,
} from '../../../stores/CoursePlannerStores';
import ScheduleSelector from './ScheduleSelector.svelte';

vi.mock('svelte/transition', () => ({ slide: () => ({ duration: 0 }) }));

const click = (title: string) => fireEvent.click(screen.getByTitle(title));

beforeEach(() => {
  CurrentScheduleStore.set({ scheduleName: 'Plan A', selections: [] });
  NonselectedScheduleStore.set([{ scheduleName: 'Plan B', selections: [] }]);
  AddCustomEventStore.set(false);
  render(ScheduleSelector);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('opens the event form without creating a schedule', async () => {
  await click('Add custom event');
  expect(get(AddCustomEventStore)).toBe(true);
  expect(get(CurrentScheduleStore).scheduleName).toBe('Plan A');
});

it.each(['collapsed', 'expanded'])('creates a new schedule from the %s list', async (state) => {
  if (state === 'expanded') await click('Show schedules');
  await fireEvent.click(screen.getByText('Create new schedule'));
  expect(get(CurrentScheduleStore)).toEqual({ scheduleName: 'New schedule', selections: [] });
  expect(get(NonselectedScheduleStore).map((schedule) => schedule.scheduleName)).toEqual(['Plan A', 'Plan B']);
  expect(get(AddCustomEventStore)).toBe(false);
});

it('switches from the highlighted schedule to another row', async () => {
  await click('Show schedules');
  expect(screen.getByTitle('Current schedule').textContent?.trim()).toBe('Plan A');
  await click('Switch to Plan B');
  expect(get(CurrentScheduleStore).scheduleName).toBe('Plan B');
  expect(get(NonselectedScheduleStore)[0].scheduleName).toBe('Plan A');
});

it.each(['Plan A', 'Plan B'])('duplicates %s independently', async (name) => {
  const source = name === 'Plan A' ? get(CurrentScheduleStore) : get(NonselectedScheduleStore)[0];
  source.selections.push({
    id: '1',
    name: 'Study',
    days: ['M'],
    startTime: 10,
    endTime: 11,
    location: '',
    notes: '',
    colorNumber: 0,
  });
  await click('Show schedules');
  await click('Duplicate ' + name);
  const copy = get(CurrentScheduleStore);
  expect(copy.scheduleName).toBe('Copy of ' + name);
  expect(copy.selections).toEqual(source.selections);
  expect(copy.selections[0]).not.toBe(source.selections[0]);
  expect(get(NonselectedScheduleStore)).toHaveLength(2);
});

it.each(['Plan A', 'Plan B'])('confirms deletion of %s and protects the last schedule', async (name) => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  await click('Show schedules');
  await click('Delete ' + name);
  expect(get(NonselectedScheduleStore)).toHaveLength(1);
  await click('Delete ' + name);
  expect(confirm).toHaveBeenCalledTimes(2);
  expect(get(CurrentScheduleStore).scheduleName).toBe(name === 'Plan A' ? 'Plan B' : 'Plan A');
  expect(get(NonselectedScheduleStore)).toHaveLength(0);
  expect(screen.getByTitle('Keep at least one schedule').hasAttribute('disabled')).toBe(true);
});
