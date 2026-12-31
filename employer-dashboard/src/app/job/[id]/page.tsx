import type { Metadata } from "next";
import { cache } from "react";
import { PublicJob } from "@/components/public/PublicJob";
import { getPublic } from "@/lib/publicApi";
import { describeJob, jobPostingJson } from "@/lib/publicJob";
import type { Job } from "@/types";

type Props = { params: Promise<{ id: string }> };

const getJob = cache((id: string) =>
  getPublic<Job>(`/jobs/${encodeURIComponent(id)}?include_related=false`)
);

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
