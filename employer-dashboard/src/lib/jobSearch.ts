import type { EmploymentType, WorkArrangement } from "@/types";

// The labels exist in the browser only, and the server needs the values. TypeScript finds a missing one.
const EMPLOYMENT: Record<Exclude<EmploymentType, "remote">, true> = {
  "full-time": true,
  "part-time": true,
  contract: true,
  internship: true,
};
const ARRANGEMENTS: Record<WorkArrangement, true> = {
  "on-site": true,
  hybrid: true,
  remote: true,
};

/** What someone chose on the page with all open jobs. Empty means no choice. */
export interface JobSearch {
  q: string;
  location: string;
  employment_type: string;
  work_arrangement: string;
}

type Params = Record<string, string | string[] | undefined>;

const PAGE_SIZE = 20;
const LAST_PAGE = 10_000;

/** Addresses can hold anything, so choices that do not exist count as none. */
export function readJobSearch(params: Params): { search: JobSearch; page: number } {
  const text = (name: string) => {
    const value = params[name];
    return (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 200) ?? "";
  };
  const choice = (name: string, options: object) =>
    Object.hasOwn(options, text(name)) ? text(name) : "";
  const page = /^\d{1,5}$/.test(text("page")) ? Number(text("page")) : 1;
  return {
    search: {
      q: text("q"),
      location: text("location"),
      employment_type: choice("employment_type", EMPLOYMENT),
      work_arrangement: choice("work_arrangement", ARRANGEMENTS),
    },
    page: Math.min(Math.max(page, 1), LAST_PAGE),
  };
}

export const isFiltered = (search: JobSearch) => Object.values(search).some(Boolean);

const queryOf = (search: JobSearch) =>
  new URLSearchParams(Object.entries(search).filter(([, value]) => value));

/** The address of the page with these results. */
export function jobSearchPath(search: JobSearch, page = 1): string {
  const query = queryOf(search);
  if (page > 1) query.set("page", String(page));
  return query.size ? `/job?${query}` : "/job";
}

/** The same search for the API. */
export function jobSearchRequest(search: JobSearch, page: number): string {
  const query = queryOf(search);
  query.set("page", String(page));
  query.set("limit", String(PAGE_SIZE));
  return `/jobs/search?${query}`;
}
