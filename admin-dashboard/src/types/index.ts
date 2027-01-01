import { translated } from "@/i18n";

export type UserRole = "job_seeker" | "employer" | "admin";
export const ROLE_LABELS = translated<UserRole>({
  job_seeker: "Job seeker",
  employer: "Employer",
  admin: "Administrator",
});

export type JobStatus = "draft" | "published" | "closed" | "expired";
export const JOB_STATUS_LABELS = translated<JobStatus>({
  draft: "Draft",
  published: "Published",
  closed: "Closed",
  expired: "Expired",
});

export const EMPLOYMENT_TYPE_LABELS: Record<string, string> = translated({
  "full-time": "Full time",
  "part-time": "Part time",
  contract: "Contract",
  internship: "Internship",
  remote: "Remote",
});

export type ApplicationStatus =
  | "applied"
  | "viewed"
  | "shortlisted"
  | "interviewed"
  | "offered"
  | "hired"
  | "rejected"
  | "withdrawn";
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

export type VerificationStatus = "unverified" | "pending" | "approved" | "rejected";
export const VERIFICATION_LABELS = translated<VerificationStatus>({
  unverified: "Not requested",
  pending: "Waiting for review",
  approved: "Verified",
  rejected: "Rejected",
});

export type ReportStatus = "open" | "resolved" | "dismissed";
export const REPORT_STATUS_LABELS = translated<ReportStatus>({
  open: "Open",
  resolved: "Resolved",
  dismissed: "Dismissed",
});
export const REPORT_TONES = { open: "waiting", resolved: "good", dismissed: "neutral" } as const;
export const REPORT_REASONS = translated<string>({
  scam: "Looks like a scam",
  "asks-for-money": "Asks for money",
  misleading: "Misleading",
  discrimination: "Discrimination",
  "not-available": "Job is not available",
  other: "Something else",
});

export const MESSAGE_REPORT_REASONS = translated<string>({
  scam: "Looks like a scam",
  "asks-for-money": "Asks for money",
  harassment: "Insults or harassment",
  discrimination: "Discrimination",
  other: "Something else",
});

/** Options for a picker from a map of labels. */
export function optionsOf(labels: Record<string, string>) {
  return Object.entries(labels).map(([value, label]) => ({ value, label }));
}

/** The signed-in administrator. */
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

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
  has_next: boolean;
  has_previous: boolean;
}

export interface DailyCount {
  date: string;
  count: number;
}

export interface DashboardStats {
  total_users: number;
  users_by_role: Partial<Record<UserRole, number>>;
  total_jobs: number;
  jobs_by_status: Partial<Record<JobStatus, number>>;
  total_applications: number;
  applications_by_status: Partial<Record<ApplicationStatus, number>>;
  total_companies: number;
  companies_by_verification: Partial<Record<VerificationStatus, number>>;
  open_reports: number;
  open_message_reports: number;
  new_users_7d: number;
  new_users_30d: number;
  new_jobs_7d: number;
  new_jobs_30d: number;
  active_users_24h: number;
  active_users_7d: number;
  generated_at: string;
}

export interface UserStats {
  growth_daily: DailyCount[];
}

export interface JobStats {
  posting_trend_daily: DailyCount[];
  popular_categories: { category: string; job_count: number; application_count: number }[];
}

export interface ActivityReport {
  active_users_daily: number;
  active_users_weekly: number;
  active_users_monthly: number;
  applications_last_24h: number;
  applications_last_7d: number;
  most_active_users: { user_id: string; full_name: string; email: string; activity_count: number }[];
}

export interface PerformanceReport {
  top_jobs_by_applications: {
    job_id: string;
    title: string;
    company_name?: string | null;
    applications_count: number;
  }[];
  average_applications_per_job: number;
  average_days_to_fill?: number | null;
  jobs_by_industry: Record<string, number>;
  jobs_by_employment_type: Record<string, number>;
}

export interface UserRow {
  id: string;
  email: string;
  phone?: string | null;
  first_name: string;
  last_name: string;
  role: UserRole;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
  last_login?: string | null;
}

export interface UserDetail extends UserRow {
  job_seeker_profile?: {
    title?: string | null;
    skills: string[] | null;
    experience_years?: number | null;
    city?: string | null;
  } | null;
  companies: { id: string; name: string; is_verified: boolean }[];
  application_stats: Record<string, unknown>;
  job_stats: Record<string, unknown>;
}

export interface CompanyRow {
  id: string;
  name: string;
  slug: string;
  industry?: string | null;
  city?: string | null;
  is_active: boolean;
  verification_status: VerificationStatus;
  is_verified: boolean;
  admin_notes?: string | null;
  created_at: string;
}

export interface CompanyDetail extends CompanyRow {
  owner: { id: string; email: string; full_name: string };
  description?: string | null;
  job_count: number;
  total_applications: number;
  verified_at?: string | null;
  website?: string | null;
  company_size?: string | null;
  address?: string | null;
  registration_number?: string | null;
  verification_note?: string | null;
  verification_submitted_at?: string | null;
}

export interface JobRow {
  id: string;
  title: string;
  status: JobStatus;
  employment_type: string;
  location?: string | null;
  category?: string | null;
  company: { id: string; name: string };
  views_count: number;
  applications_count: number;
  is_hidden: boolean;
  is_featured: boolean;
  is_flagged: boolean;
  posted_date?: string | null;
  created_at: string;
}

export interface JobDetail extends JobRow {
  description: string;
  admin_notes?: string | null;
}

export type ModerationAction =
  | "approve"
  | "reject"
  | "flag"
  | "unflag"
  | "hide"
  | "unhide"
  | "feature"
  | "unfeature";

export interface JobReport {
  id: string;
  reason: string;
  details: string | null;
  status: ReportStatus;
  admin_notes: string | null;
  reviewed_at: string | null;
  created_at: string;
  job_id: string;
  job_title: string;
  job_is_hidden: boolean;
  company_name: string;
  reporter_email: string | null;
}

export interface MessageReport {
  id: string;
  reason: string;
  details: string | null;
  status: ReportStatus;
  admin_notes: string | null;
  reviewed_at: string | null;
  created_at: string;
  message: string;
  message_sent_at: string;
  message_is_removed: boolean;
  from_applicant: boolean;
  sender_email: string | null;
  reporter_email: string | null;
  job_title: string;
  company_name: string;
}

export interface ApplicationRow {
  id: string;
  status: ApplicationStatus;
  applied_at: string;
  updated_at: string;
  job_id: string;
  job_title: string;
  company_name: string;
  applicant_name: string;
}

export interface AuditEntry {
  id: string;
  admin_email?: string | null;
  action_type: string;
  resource_type: string;
  resource_id?: string | null;
  changes?: Record<string, unknown> | null;
  ip_address?: string | null;
  user_agent?: string | null;
  created_at: string;
}
