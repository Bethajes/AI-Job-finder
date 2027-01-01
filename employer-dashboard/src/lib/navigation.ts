export const SESSION_COOKIE = "jobfinder_employer";

/** Pages for people who may have no account: jobs, companies and help, and what search engines read. */
export const isPublicPage = (pathname: string) =>
  /^\/(job|job\/.*|company\/.*|help|delete-account|robots\.txt|sitemap\.xml)$/.test(pathname);

/**
 * Only follow a `next` parameter that stays on this site. Anything else, such
 * as `//evil.example` or `/\evil.example`, would be an open redirect.
 */
export function safeNextPath(next: string | null | undefined): string | undefined {
  if (!next || !/^\/(?![/\\])/.test(next) || /[\u0000-\u001f\\]/.test(next)) return undefined;
  return next;
}
