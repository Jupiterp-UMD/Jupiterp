/**
 * This file is part of Jupiterp. For terms of use, please see the file
 * called LICENSE at the top level of the Jupiterp source tree (online at
 * https://github.com/atcupps/Jupiterp/LICENSE).
 */
import { get } from 'svelte/store';
import { expect, test, vi } from 'vitest';
import { CourseSearchFilterStore, SearchResultsStore } from '../../stores/CoursePlannerStores';
import * as courseGpa from './CourseGpa';
import { setSearchResults } from './CourseSearch';

vi.mock('#lib/client', () => ({
  client: {
    coursesWithSections: () => ({ ok: () => true, data: [{ courseCode: 'CMSC131' }] }),
  },
}));

vi.mock('../api/JupiterpApi', () => ({ courseGradeSummary: vi.fn() }));

test('clearing the search while GPAs load keeps the results empty', async () => {
  CourseSearchFilterStore.set({ serverSideFilters: {}, clientSideFilters: { minGpa: 3 } });
  const lookup = vi.spyOn(courseGpa, 'loadCourseGpas').mockImplementationOnce(async () => {
    await setSearchResults('');
    return { gpas: new Map([['CMSC131', 3.5]]), failed: new Set<string>() };
  });

  await setSearchResults('131');

  expect(lookup).toHaveBeenCalledWith(['CMSC131']);
  expect(get(SearchResultsStore)).toEqual([]);
});
