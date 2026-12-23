/**
 * This file is part of Jupiterp. For terms of use, please see the file
 * called LICENSE at the top level of the Jupiterp source tree (online at
 * https://github.com/atcupps/Jupiterp/LICENSE).
 *
 *
 * @fileoverview Functions relating to searching for courses in Jupiterp.
 */

import type { ClassMeeting } from '@jupiterp/jupiterp';

/* Colors for courses on the Schedule */
const colorMapping = [
  '#B3C8F2',
  '#F2B3B3',
  '#F2EFB3',
  '#B3F2E6',
  '#DEB3F2',
  '#B8F2B3',
  '#f2c996',
  '#EDAFD6',
  '#E6CDE3',
  '#FEDFCC',
  '#ADE0F6',
  '#FDD4F3',
  '#C4BBF1',
  '#D3F4BA',
  '#AAEFF4',
  '#FFC6B0',
];

/**
 * Gets the color hex code from a `num` index; used to assign colors to
 * courses to differentiate them on the Schedule.
 * @params num A key to get a color
 * @returns A hex code color string
 */
export function getColorFromNumber(num: number): string {
  return colorMapping[num % colorMapping.length];
}

/**
 * Identifies one section's blocks on the Schedule. Set as a data attribute on
 * each block so the course info popout can find the block it belongs beside,
 * and tell a click on a block apart from a click elsewhere.
 * @returns A key unique to the course and section
 */
export function courseInfoKey(courseCode: string, sectionCode: string): string {
  return `${courseCode}/${sectionCode}`;
}

/**
 * Identifies one block among the several a section has on the Schedule: the
 * one in a given day's column that starts at a given time. Made from what the
 * block shows rather than from the block's element or its position in the
 * column, because the Schedule rebuilds blocks when selections change.
 * @param day The name of the Schedule column the block is in
 * @param meeting The meeting the block shows
 * @returns A key unique to the block within its section, unless the section
 *          has two meetings in the same column that start at the same time
 */
export function courseInfoAnchorKey(day: string, meeting: ClassMeeting): string {
  // A meeting with no classtime ('TBA', 'OnlineAsync', ...) is named by what
  // kind it is.
  const time = typeof meeting === 'string' ? meeting : meeting.classtime.start;
  return `${day}/${time}`;
}
