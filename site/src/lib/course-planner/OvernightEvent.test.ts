/**
 * This file is part of Jupiterp. For terms of use, please see the file
 * called LICENSE at the top level of the Jupiterp source tree (online at
 * https://github.com/atcupps/Jupiterp/LICENSE).
 */

import { expect, test } from 'vitest';
import { schedulify } from './Schedule';
import { eventEndDate } from './EventDate';
import { endMinutes, parseTime } from '../../components/course-planner/course-search/eventTime';

const event = {
  id: 'study',
  name: 'Study',
  days: ['M', 'F'],
  startTime: 12.5,
  endTime: 24,
  notes: '',
  location: '',
  colorNumber: 0,
};

test('midnight ends the event without creating a zero-length continuation', () => {
  expect(endMinutes('12:30', parseTime('12 am'))).toBe(1440);
  const schedule = schedulify([event]);
  expect(schedule.monday[0].meeting).toMatchObject({ classtime: { start: 12.5, end: 24 } });
  expect(schedule.tuesday).toHaveLength(0);
  expect(schedule.saturday).toBeUndefined();
});

test('overnight meetings continue with the same event ID, including on Saturday', () => {
  const endTime = endMinutes('12:30', parseTime('1:15am')) / 60;
  const schedule = schedulify([{ ...event, endTime }]);
  for (const day of [schedule.tuesday, schedule.saturday]) {
    expect(day?.[0]).toMatchObject({ id: event.id, meeting: { classtime: { start: 0, end: 1.25 } } });
  }
});

test('calendar export advances the date only for next-day end times', () => {
  expect(eventEndDate('20261231', 23.75)).toBe('20261231');
  expect(eventEndDate('20261231', 24)).toBe('20270101');
  expect(eventEndDate('20280228', 25)).toBe('20280229');
});
