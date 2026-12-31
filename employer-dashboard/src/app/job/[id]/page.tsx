import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { PublicJob } from "@/components/jobs/PublicJob";
import { API_BASE_URL } from "@/lib/config";
import { describeJob, jobPostingJson } from "@/lib/publicJob";
import type { Job } from "@/types";

type Props = { params: Promise<{ id: string }> };

/** Read without an account, so the API leaves out drafts, closed and removed jobs. */
const getJob = cache(async (id: string): Promise<Job> => {
  const response = await fetch(
    `${API_BASE_URL}/jobs/${encodeURIComponent(id)}?include_related=false`,
    { cache: "no-store", signal: AbortSignal.timeout(10_000) }
  );
  // 422 is an address that was cut off.
  if (response.status === 404 || response.status === 422) notFound();
  if (!response.ok) throw new Error(`The API answered ${response.status}`);
  return response.json();
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return describeJob(await getJob((await params).id));
}

export default async function PublicJobPage({ params }: Props) {
  const job = await getJob((await params).id);
  return (
    <>
      {job.is_open && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jobPostingJson(job) }}
        />
      )}
      <PublicJob job={job} />
    </>
  );
}
