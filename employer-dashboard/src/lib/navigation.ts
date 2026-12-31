export const SESSION_COOKIE = "jobfinder_employer";

/**
 * Only follow a `next` parameter that stays on this site. Anything else, such
 * as `//evil.example` or `/\evil.example`, would be an open redirect.
 */
export function safeNextPath(next: string | null | undefined): string | undefined {
  if (!next || !/^\/(?![/\\])/.test(next) || /[\u0000-\u001f\\]/.test(next)) return undefined;
  return next;
}
