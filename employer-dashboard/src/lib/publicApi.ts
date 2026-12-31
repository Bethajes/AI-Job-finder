import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { API_BASE_URL } from "@/lib/config";

/**
 * Read on the server without an account, so the API leaves out drafts, closed
 * and removed jobs, and suspended companies.
 */
export async function getPublic<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  // 422 is an address that was cut off.
  if (response.status === 404 || response.status === 422) notFound();
  if (!response.ok) throw new Error(`The API answered ${response.status}`);
  return response.json();
}

/** The address of this site as the visitor sees it, behind the proxy of the host. */
export async function siteOrigin(): Promise<string> {
  const sent = await headers();
  const host = sent.get("x-forwarded-host") ?? sent.get("host");
  const protocol = sent.get("x-forwarded-proto")?.split(",")[0];
  return `${protocol ?? "http"}://${host}`;
}
