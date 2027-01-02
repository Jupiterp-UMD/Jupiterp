/**
 * This file is part of Jupiterp. For terms of use, please see the file
 * called LICENSE at the top level of the Jupiterp source tree (online at
 * https://github.com/atcupps/Jupiterp/LICENSE).
 *
 *
 * @fileoverview Unit tests for ClassMeetingUtils.ts
 */

import type { ClassMeeting } from '@jupiterp/jupiterp';
import { courseInfoAnchorKey, courseInfoKey } from './ClassMeetingUtils';
import { describe, expect, test } from 'vitest';

function meetingAt(start: number, end: number, days: string = 'MWF'): ClassMeeting {
  return {
    classtime: { days, start, end },
    location: { building: 'IRB', room: '0324' },
  };
}

describe('courseInfoKey', () => {
  test('tells sections of one course apart', () => {
    expect(courseInfoKey('CMSC330', '0101')).not.toBe(courseInfoKey('CMSC330', '0102'));
  });
});

describe('courseInfoAnchorKey', () => {
  test('is the same for a block however many times it is rebuilt', () => {
    expect(courseInfoAnchorKey('Mon', meetingAt(13, 13.83))).toBe(courseInfoAnchorKey('Mon', meetingAt(13, 13.83)));
  });

  test("tells one meeting's blocks on different days apart", () => {
    const meeting = meetingAt(13, 13.83);
    expect(courseInfoAnchorKey('Mon', meeting)).not.toBe(courseInfoAnchorKey('Wed', meeting));
  });

  test('tells two meetings on the same day apart', () => {
    const lecture = meetingAt(9.5, 10.75, 'TuTh');
    const discussion = meetingAt(14, 14.83, 'Tu');
    expect(courseInfoAnchorKey('Tue', lecture)).not.toBe(courseInfoAnchorKey('Tue', discussion));
  });

  test('handles meetings that have no classtime', () => {
    expect(courseInfoAnchorKey('Other', 'TBA')).toBe(courseInfoAnchorKey('Other', 'TBA'));
    expect(courseInfoAnchorKey('Other', 'TBA')).not.toBe(courseInfoAnchorKey('Other', 'OnlineAsync'));
  });
});
