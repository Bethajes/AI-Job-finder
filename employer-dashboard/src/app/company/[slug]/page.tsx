import type { Metadata } from "next";
import { cache } from "react";
import { PublicCompany } from "@/components/public/PublicCompany";
import { getPublic } from "@/lib/publicApi";
import { describeCompany } from "@/lib/publicJob";
import type { JobSearchPage, PublicCompanyProfile } from "@/types";

type Props = { params: Promise<{ slug: string }> };

const getCompany = cache((slug: string) =>
  getPublic<PublicCompanyProfile>(`/companies/${encodeURIComponent(slug)}`)
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return describeCompany(await getCompany((await params).slug));
}

export default async function PublicCompanyPage({ params }: Props) {
  const company = await getCompany((await params).slug);
  // Hardly any company has more open jobs. The page says so when one does.
  const jobs = await getPublic<JobSearchPage>(`/jobs/search?company_id=${company.id}&limit=100`);
  return <PublicCompany company={company} jobs={jobs} />;
}
