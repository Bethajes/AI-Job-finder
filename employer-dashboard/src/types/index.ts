import { t, translated, type Text } from "@/i18n";

/** Choices for a picker. */
function optionsOf<K extends string>(texts: Record<K, Text>): { value: K; label: string }[] {
  const labels = translated(texts);
  return (Object.keys(texts) as K[]).map((value) => ({
    value,
    get label() {
      return labels[value];
    },
  }));
}

export type UserRole = "job_seeker" | "employer" | "admin";

export type EmploymentType =
  | "full-time"
  | "part-time"
  | "contract"
  | "internship"
  | "remote";

export type ExperienceLevel = "entry" | "mid" | "senior" | "lead";

export type JobStatus = "draft" | "published" | "closed" | "expired";

export type ApplicationStatus =
  | "applied"
  | "viewed"
  | "shortlisted"
  | "interviewed"
  | "offered"
  | "hired"
  | "rejected"
  | "withdrawn";

export const EMPLOYMENT_TYPES = optionsOf<Exclude<EmploymentType, "remote">>({
  "full-time": "Full time",
  "part-time": "Part time",
  contract: "Contract",
  internship: "Internship",
});

export type WorkArrangement = "on-site" | "hybrid" | "remote";
export const WORK_ARRANGEMENTS = optionsOf<WorkArrangement>({
  "on-site": "On site",
  hybrid: "Hybrid",
  remote: "Remote",
});

export type EducationLevel =
  | "none"
  | "high-school"
  | "tvet"
  | "diploma"
  | "bachelor"
  | "master"
  | "doctorate";
export const EDUCATION_LEVELS = optionsOf<EducationLevel>({
  none: "No formal education needed",
  "high-school": "High school",
  tvet: "TVET certificate",
  diploma: "Diploma",
  bachelor: "Bachelor's degree",
  master: "Master's degree",
  doctorate: "Doctorate",
});

export const EXPERIENCE_LEVELS = optionsOf<ExperienceLevel>({
  entry: "Entry level or graduate",
  mid: "Mid level",
  senior: "Senior",
  lead: "Lead",
});

export const JOB_STATUSES: JobStatus[] = ["draft", "published", "closed", "expired"];

/** What people see for each status. The API keeps the short names. */
export const APPLICATION_STATUS_LABELS = translated<ApplicationStatus>({
  applied: "New",
  viewed: "Under review",
  shortlisted: "Shortlisted",
  interviewed: "Interview",
  offered: "Offer made",
  hired: "Accepted",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
});
export const APPLICATION_STATUSES = Object.keys(APPLICATION_STATUS_LABELS) as ApplicationStatus[];

export type LanguageLevel = "basic" | "conversational" | "fluent" | "native";
export const LANGUAGE_LEVEL_LABELS = translated<LanguageLevel>({
  basic: "Basic",
  conversational: "Conversational",
  fluent: "Fluent",
  native: "Native",
});

export const JOB_STATUS_LABELS = translated<JobStatus>({
  draft: "Draft",
  published: "Published",
  closed: "Closed",
  expired: "Expired",
});

export interface User {
  id: string;
  email: string;
  phone?: string | null;
  first_name: string;
  last_name: string;
  role: UserRole;
  /** Of emails and notifications. */
  language: "en" | "am";
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface CompanyBrief {
  id: string;
  name: string;
  slug: string;
  logo_url?: string | null;
  city?: string | null;
  is_verified: boolean;
}

export interface Job {
  id: string;
  title: string;
  description: string;
  requirements: string[];
  responsibilities: string[];
  /** What everyone who applies must answer. */
  questions: string[];
  employment_type: EmploymentType;
  experience_level: ExperienceLevel;
  salary_min?: number | null;
  salary_max?: number | null;
  currency: string;
  location?: string | null;
  region?: string | null;
  work_arrangement: WorkArrangement;
  education_level?: EducationLevel | null;
  vacancies: number;
  industry?: string | null;
  is_remote: boolean;
  is_open: boolean;
  company_id: string;
  posted_by_id: string | null;
  company: CompanyBrief;
  status: JobStatus;
  application_deadline?: string | null;
  posted_date?: string | null;
  closing_date?: string | null;
  views_count: number;
  applications_count: number;
  is_featured: boolean;
  category?: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
  has_next: boolean;
  has_previous: boolean;
}

/** GET /jobs/search */
export type JobSearchItem = Pick<
  Job,
  | "id"
  | "title"
  | "company"
  | "employment_type"
  | "work_arrangement"
  | "is_remote"
  | "is_featured"
  | "location"
  | "salary_min"
  | "salary_max"
  | "currency"
  | "posted_date"
  | "application_deadline"
>;

export interface JobSearchPage extends Page<JobSearchItem> {
  /** No job has the words. These only resemble them. */
  is_similar: boolean;
}

/** GET /companies/{slug} */
export interface PublicCompanyProfile extends CompanyBrief {
  description?: string | null;
  industry?: string | null;
  company_size?: string | null;
  website?: string | null;
  open_jobs: number;
}

/** GET /jobs/mine */
export interface OwnJob extends Job {
  /** Taken down by a moderator. */
  is_hidden: boolean;
}

export interface ApplicationJobBrief {
  id: string;
  title: string;
  employment_type: string;
  location?: string | null;
  is_remote: boolean;
  company_name: string;
}

export interface ApplicantSummary {
  id: string;
  full_name: string;
  email: string;
  headline?: string | null;
  location?: string | null;
  experience_years?: number | null;
  photo_url?: string | null;
}

export interface Application {
  id: string;
  job_id: string;
  applicant_id: string;
  status: ApplicationStatus;
  cover_letter?: string | null;
  /** With the questions as they were when the person applied. */
  answers: { question: string; answer: string }[];
  resume_file_name: string | null;
  additional_documents: unknown[];
  source: "web" | "mobile" | "api" | "referral";
  applied_at: string;
  updated_at: string;
  viewed_at?: string | null;
  interview_date?: string | null;
  /** An address, a phone number or a link. */
  interview_place?: string | null;
  /** When the applicant said that they will come. */
  interview_confirmed_at?: string | null;
  /** From the applicant, and not seen by anyone in the team. */
  unread_messages: number;
  job: ApplicationJobBrief;
  applicant: ApplicantSummary;
  employer_notes?: string | null;
  /** The applicant's skills that the job mentions. */
  matching_skills: string[];
  /** Where the employer can move it from here. */
  next_statuses: ApplicationStatus[];
}

export interface ChatMessage {
  id: string;
  /** Empty when an administrator removed it. */
  body: string | null;
  is_removed: boolean;
  from_applicant: boolean;
  /** Empty when that person's account no longer exists. */
  sender_name: string | null;
  read_at: string | null;
  created_at: string;
  is_reported: boolean;
}

export const MESSAGE_REPORT_REASONS = translated<string>({
  scam: "Looks like a scam",
  "asks-for-money": "Asks for money",
  harassment: "Insults or harassment",
  discrimination: "Discrimination",
  other: "Something else",
});

export type VerificationStatus = "unverified" | "pending" | "approved" | "rejected";

/** The employer's own company (GET /companies/me) */
export interface CompanyProfile extends CompanyBrief {
  owner_id: string;
  description: string | null;
  country: string | null;
  address: string | null;
  industry: string | null;
  company_size: string | null;
  website: string | null;
  is_active: boolean;
  verification_status: VerificationStatus;
  registration_number: string | null;
  verification_note: string | null;
  verification_submitted_at: string | null;
  verification_feedback: string | null;
  profile_completeness: number | null;
  created_at: string;
  updated_at: string;
}

/** GET /meta/reference */
export interface ReferenceData {
  country: string;
  currency: string;
  regions: { name: string; cities: string[] }[];
  industries: string[];
  job_categories: string[];
  languages: string[];
}

/** GET /applications/{id} for the employer */
export interface ApplicationDetail extends Application {
  status_changes: { status: ApplicationStatus; changed_at: string }[];
  applicant_phone: string | null;
  applicant_profile: {
    bio: string | null;
    skills: string[] | null;
    languages: { name: string; proficiency: LanguageLevel }[] | null;
    education: EducationEntry[] | null;
    work_experience: WorkEntry[] | null;
  } | null;
}

/** GET /applications/company/statistics */
export interface RecruitmentStatistics {
  total_jobs: number;
  jobs_by_status: Partial<Record<JobStatus, number>>;
  total_views: number;
  total_applications: number;
  applications_by_status: Partial<Record<ApplicationStatus, number>>;
  applications_last_30_days: { date: string; count: number }[];
  top_jobs: { id: string; title: string; views_count: number; applications_count: number }[];
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, string>;
  read_at: string | null;
  created_at: string;
}

export const labelOf = (options: { value: string; label: string }[], value?: string | null) =>
  options.find((option) => option.value === value)?.label;

export function formatSalary(job: Pick<Job, "salary_min" | "salary_max" | "currency">): string {
  const fmt = (n: number) =>
    new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(n);
  if (job.salary_min && job.salary_max)
    return `${fmt(job.salary_min)} - ${fmt(job.salary_max)} ${job.currency}`;
  if (job.salary_min) return t("From {amount} {currency}", { amount: fmt(job.salary_min), currency: job.currency });
  if (job.salary_max) return t("Up to {amount} {currency}", { amount: fmt(job.salary_max), currency: job.currency });
  return t("Negotiable");
}

export interface EducationEntry {
  institution: string;
  degree: string;
  field_of_study?: string | null;
  start_year?: number | null;
  end_year?: number | null;
}

/** Dates are months: 2024-09. */
export interface WorkEntry {
  job_title: string;
  company: string;
  location?: string | null;
  start_date: string;
  end_date?: string | null;
  description?: string | null;
}

export interface TeamPerson {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
}

/** GET /companies/me/{id}/team */
export interface Team {
  owner: TeamPerson;
  members: TeamPerson[];
  /** Empty for anyone but the owner. */
  invitations: { id: string; email: string; expires_at: string }[];
}

/** GET /companies/invitations */
export interface ReceivedInvitation {
  id: string;
  company: CompanyBrief;
  expires_at: string;
}
