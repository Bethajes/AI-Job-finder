import type { Metadata } from "next";
import type { Job, PublicCompanyProfile } from "@/types";

/** Every app and the emails can link here. Anyone can open it without an account. */
export const publicJobPath = (id: string) => `/job/${id}`;

export const publicCompanyPath = (slug: string) => `/company/${encodeURIComponent(slug)}`;

const SCHEMA_TYPES: Record<string, string> = {
  "full-time": "FULL_TIME",
  "part-time": "PART_TIME",
  contract: "CONTRACTOR",
  internship: "INTERN",
};

/** What Telegram, WhatsApp and search engines show for a link. In English: they send no language. */
export function describeJob(job: Job): Metadata {
  const amount = (value: number) => value.toLocaleString("en-US", { maximumFractionDigits: 0 });
  const amounts = [job.salary_min, job.salary_max].filter((value) => value != null);
  const facts = [
    job.is_remote ? "Remote" : job.location,
    [...new Set(amounts)].map(amount).join(" to ") && `${[...new Set(amounts)].map(amount).join(" to ")} ${job.currency}`,
    job.description.replace(/\s+/g, " "),
  ];
  return {
    ...preview(`${job.title}, ${job.company.name}`, facts, job.company.logo_url),
    robots: job.is_open ? undefined : { index: false },
  };
}

export function describeCompany(company: PublicCompanyProfile): Metadata {
  const jobs = company.open_jobs === 1 ? "1 open job" : `${company.open_jobs} open jobs`;
  const facts = [jobs, company.city, company.description?.replace(/\s+/g, " ")];
  return preview(company.name, facts, company.logo_url);
}

function preview(title: string, facts: (string | null | undefined)[], logo?: string | null): Metadata {
  const text = facts.filter(Boolean).join(" · ");
  const description = text.length > 200 ? `${text.slice(0, 199).trimEnd()}…` : text;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      siteName: "JobFinder",
      type: "website",
      ...(logo && /^https:/.test(logo) ? { images: [logo] } : {}),
    },
    twitter: { card: "summary", title, description },
  };
}

/** For Google's job search. `<` is escaped, so a description cannot end the script. */
export function jobPostingJson(job: Job): string {
  const paragraphs = [job.description, ...job.responsibilities, ...job.requirements];
  const escapeHtml = (text: string) =>
    text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const amounts = {
    minValue: job.salary_min ?? undefined,
    maxValue: job.salary_max ?? undefined,
  };
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join(""),
    datePosted: job.posted_date ?? undefined,
    validThrough: job.application_deadline ?? undefined,
    employmentType: SCHEMA_TYPES[job.employment_type],
    hiringOrganization: { "@type": "Organization", name: job.company.name },
    ...(job.is_remote
      ? {
          jobLocationType: "TELECOMMUTE",
          applicantLocationRequirements: { "@type": "Country", name: "Ethiopia" },
        }
      : {
          jobLocation: {
            "@type": "Place",
            address: {
              "@type": "PostalAddress",
              addressLocality: job.location ?? undefined,
              addressRegion: job.region ?? undefined,
              addressCountry: "ET",
            },
          },
        }),
    ...(amounts.minValue != null || amounts.maxValue != null
      ? {
          baseSalary: {
            "@type": "MonetaryAmount",
            currency: job.currency,
            value: { "@type": "QuantitativeValue", ...amounts, unitText: "MONTH" },
          },
        }
      : {}),
  }).replace(/</g, "\\u003c");
}
