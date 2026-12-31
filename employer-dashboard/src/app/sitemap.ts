import type { MetadataRoute } from "next";
import { getPublic, siteOrigin } from "@/lib/publicApi";
import { publicCompanyPath, publicJobPath } from "@/lib/publicJob";
import type { JobSearchPage } from "@/types";

const MAX_PAGES = 10;

/** The newest 1,000 open jobs, and the companies that offer them. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = await siteOrigin();
  const read = (page: number) =>
    getPublic<JobSearchPage>(`/jobs/search?sort_by=posted_date&limit=100&page=${page}`);
  const first = await read(1);
  const others = Array.from({ length: Math.min(first.pages, MAX_PAGES) - 1 }, (_, i) => read(i + 2));
  const jobs = [first, ...(await Promise.all(others))].flatMap(({ items }) => items);
  const companies = new Set(jobs.map(({ company }) => company.slug));
  return [
    ...["/job", "/help", "/delete-account"].map((path) => ({ url: origin + path })),
    ...jobs.map((job) => ({
      url: origin + publicJobPath(job.id),
      lastModified: job.posted_date ?? undefined,
    })),
    ...[...companies].map((slug) => ({ url: origin + publicCompanyPath(slug) })),
  ];
}
