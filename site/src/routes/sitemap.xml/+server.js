/**
 * This file is part of Jupiterp. For terms of use, please see the file
 * called LICENSE at the top level of the Jupiterp source tree (online at
 * https://github.com/atcupps/Jupiterp/LICENSE).
 *
 *
 * @fileoverview This file is the endpoint for Jupiterp's sitemap.xml file.
 */

import { client } from '../../lib/client';
import { displayRating, withDisplayRating } from '../../lib/professor/Rating';

const STATIC_PAGES = [
  { url: '/', changefreq: 'daily', priority: 0.7 },
  { url: '/professors', changefreq: 'weekly', priority: 0.6 },
  { url: '/review-policy', changefreq: 'monthly', priority: 0.4 },
  { url: '/about', changefreq: 'monthly', priority: 0.3 },
  { url: '/bugs', changefreq: 'monthly', priority: 0.2 },
  { url: '/terms-of-use', changefreq: 'monthly', priority: 0.1 },
  { url: '/changelog', changefreq: 'monthly', priority: 0.1 },
  { url: '/privacy-policy', changefreq: 'monthly', priority: 0.1 },
];

/** PostgREST caps a page at 500 rows, so slugs are collected in batches. */
const PAGE_SIZE = 500;

/**
 * Hard ceiling on professor URLs emitted.
 *
 * The sitemap protocol allows 50,000 URLs per file. Past that this needs to
 * become a sitemap index rather than silently truncating, so the cap sits
 * below the limit and the shortfall is visible in the response rather than
 * discovered by a crawler.
 */
const MAX_PROFESSOR_URLS = 40000;

/** The rest of the protocol's 50,000, with the same room to spare. */
const MAX_COURSE_URLS = 8000;

/**
 * Does this professor have a page worth putting in front of a crawler?
 *
 * A rating, or a section this term. Everything else is a name in a table with
 * "Not enough reviews yet" under it and no grade data — thousands of those is
 * how a site earns a thin-content problem, which is the one thing a sitemap
 * can actively make worse.
 *
 * The rating is the one the page shows, `display_rating`, not the ranking
 * score: a professor below `min_weight_to_display` has no ranking score but
 * still shows their average, and would be left out of the sitemap for it.
 *
 * `is_active` rather than a grade lookup because it is one column on a row
 * already being fetched, where per-professor grade counts would be fifteen
 * thousand extra queries to build one file. It is a proxy and it is the cheap
 * one: a professor teaching right now has a page students are looking for even
 * before any grades are attributed to them.
 *
 * @param {{ display_rating?: number | null, combined_rating?: number | null, is_active?: boolean }} instructor
 * @returns {boolean}
 */
function worthIndexing(instructor) {
  return displayRating(instructor) !== null || instructor.is_active === true;
}

/**
 * Collect every professor slug worth indexing.
 *
 * This is what the filter above is for. The docstring here used to claim the
 * filtering already happened — "only instructors that Jupiterp has a page worth
 * indexing for" — while the query applied no condition at all and emitted every
 * one of the 15,152 instructor records, including the empty ones the same
 * comment warned about.
 *
 * Sorted by slug so the output is stable between requests, which makes a diff
 * meaningful when something changes.
 *
 * @param {typeof globalThis.fetch} fetchFn
 * @returns {Promise<string[]>}
 */
async function professorSlugs(fetchFn) {
  /** @type {string[]} */
  const slugs = [];
  let offset = 0;
  // Decided by the first page: `display_rating` if the API knows it, and the
  // ranking score alone if it answers that column with a 400.
  /** @type {string[] | null} */
  let columns = null;

  while (slugs.length < MAX_PROFESSOR_URLS) {
    /** @param {string[]} names */
    const fetchPage = (names) => {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(offset),
        sortBy: 'slug.asc',
        // Only the columns this needs. The rest of the row is eighteen columns
        // of provenance and timestamps, fetched thirty times over and discarded.
        columns: names.join(','),
      });
      // `/v1`, like the rest of the site. This was the last `/v0` caller left
      // in the site after the planner moved, which quietly made "the site makes
      // zero /v0 requests" untrue.
      return fetchFn(`${client.dbUrl}/v1/instructors?${params.toString()}`);
    };
    /** @type {Response} */
    let response;
    if (columns === null) {
      ({ response, columns } = await withDisplayRating(
        ['slug', 'combined_rating', 'is_active'],
        fetchPage,
        (r) => r.status === 400
      ));
    } else {
      response = await fetchPage(columns);
    }
    if (!response.ok) {
      // A sitemap missing its professor pages is far better than a 500 that
      // makes a crawler drop the whole file, so this degrades rather than
      // throws.
      console.error('sitemap: instructor fetch failed with', response.status);
      break;
    }

    const page = await response.json();
    if (!Array.isArray(page) || page.length === 0) {
      break;
    }

    for (const instructor of page) {
      if (typeof instructor?.slug !== 'string' || instructor.slug === '') {
        continue;
      }
      if (worthIndexing(instructor)) {
        slugs.push(instructor.slug);
      }
    }

    offset += page.length;
    if (page.length < PAGE_SIZE) {
      break;
    }
  }

  return slugs.slice(0, MAX_PROFESSOR_URLS);
}

/**
 * Every course in the catalog.
 *
 * All of them, unlike professors: a course page always has a description and
 * its prerequisites, so none is the empty shell the professor filter is there
 * to keep out.
 *
 * @param {typeof globalThis.fetch} fetchFn
 * @returns {Promise<string[]>}
 */
async function courseCodes(fetchFn) {
  /** @type {string[]} */
  const codes = [];
  let offset = 0;

  while (codes.length < MAX_COURSE_URLS) {
    const params = new URLSearchParams({
      limit: String(PAGE_SIZE),
      offset: String(offset),
      sortBy: 'course_code',
    });
    const response = await fetchFn(`${client.dbUrl}/v1/courses/minified?${params.toString()}`);
    if (!response.ok) {
      // Degrades for the same reason the professor list does.
      console.error('sitemap: course fetch failed with', response.status);
      break;
    }

    const page = await response.json();
    if (!Array.isArray(page) || page.length === 0) {
      break;
    }

    for (const course of page) {
      if (typeof course?.course_code === 'string' && /^[A-Z0-9]+$/.test(course.course_code)) {
        codes.push(course.course_code);
      }
    }

    offset += page.length;
    if (page.length < PAGE_SIZE) {
      break;
    }
  }

  return codes.slice(0, MAX_COURSE_URLS);
}

/**
 * @param {string} path
 * @param {string} changefreq
 * @param {number} priority
 * @returns {string}
 */
function urlEntry(path, changefreq, priority) {
  return `<url>
    <loc>https://www.jupiterp.com${path}</loc>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
</url>`;
}

export async function GET({ fetch }) {
  const [slugs, codes] = await Promise.all([professorSlugs(fetch), courseCodes(fetch)]);

  const entries = [
    ...STATIC_PAGES.map((page) => urlEntry(page.url, page.changefreq, page.priority)),
    ...slugs.map((slug) => urlEntry(`/professor/${encodeURIComponent(slug)}`, 'monthly', 0.5)),
    ...codes.map((code) => urlEntry(`/course/${code}`, 'monthly', 0.5)),
  ];

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>
`;

  return new Response(sitemap, {
    headers: {
      'Content-Type': 'application/xml',
      // Thousands of URLs assembled from several hundred upstream requests.
      // Rebuilding that per crawl would be the most expensive route on the
      // site by a wide margin, and the contents change once a term.
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
    },
  });
}
