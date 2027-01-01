import type { Metadata } from "next";
import { OpenJobs } from "@/components/public/OpenJobs";
import { isFiltered, jobSearchRequest, readJobSearch } from "@/lib/jobSearch";
import { getPublic } from "@/lib/publicApi";
import type { JobSearchPage } from "@/types";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { search } = readJobSearch(await searchParams);
  const title = "Open jobs in Ethiopia";
  const description = "Search the open jobs on JobFinder by job, company, city and type of work.";
  return {
    title,
    description,
    openGraph: { title, description, siteName: "JobFinder", type: "website" },
    // Search engines should list the jobs, not every possible search.
    robots: isFiltered(search) ? { index: false } : undefined,
  };
}

export default async function OpenJobsPage({ searchParams }: Props) {
  const { search, page } = readJobSearch(await searchParams);
  const jobs = await getPublic<JobSearchPage>(jobSearchRequest(search, page));
  return <OpenJobs search={search} jobs={jobs} />;
}
