import 'axios';

declare module 'axios' {
  export interface InternalAxiosRequestConfig {
    _retry?: boolean;
  }
}

export type UserRole = 'job_seeker' | 'employer' | 'admin';

export interface User {
  id: string;
  email: string;
  phone: string | null;
  first_name: string;
  last_name: string;
  role: UserRole;
  /** Of emails and notifications. */
  language: 'en' | 'am';
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  first_name: string;
  last_name: string;
  phone?: string | null;
  password: string;
  role?: Exclude<UserRole, 'admin'>;
  language?: 'en' | 'am';
  accepts_terms?: boolean;
}

export interface RefreshTokenPayload {
  refresh_token: string;
}

export interface MessageResponse {
  message: string;
}

export interface CompanyBrief {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  city: string | null;
  is_verified: boolean;
}

/** GET /companies/{slug} */
export interface Company extends CompanyBrief {
  description: string | null;
  industry: string | null;
  company_size: string | null;
  website: string | null;
  country: string | null;
  open_jobs: number;
}

export interface JobSearchItem {
  id: string;
  title: string;
  employment_type: string;
  experience_level: string;
  salary_min: number | null;
  salary_max: number | null;
  currency: string;
  location: string | null;
  is_remote: boolean;
  region: string | null;
  work_arrangement: string;
  is_featured: boolean;
  industry: string | null;
  company_id: string;
  company: CompanyBrief;
  posted_date: string | null;
  application_deadline: string | null;
  category: string | null;
  tags: string[];
  views_count: number;
}

export interface JobSearchResponse {
  items: JobSearchItem[];
  /** Nothing contains the words; these jobs have similar ones. */
  is_similar?: boolean;
  total: number;
  page: number;
  limit: number;
  pages: number;
  has_next: boolean;
  has_previous: boolean;
}

/** Why a job is recommended. */
export interface JobMatch {
  skills: string[];
  profession: boolean;
  place: 'city' | 'region' | 'remote' | null;
  experience: boolean;
}

export interface RecommendedJobsResponse extends JobSearchResponse {
  items: (JobSearchItem & { match: JobMatch })[];
  /** Without a profession or skills there is nothing to compare with. */
  needs_profile: boolean;
}

export interface RelatedJob extends Omit<JobSearchItem, 'relevance_score'> {
  relevance_score?: number | null;
}

export interface JobDetailResponse extends Job {
  related_jobs: RelatedJob[];
}

export interface JobFilters {
  q?: string;
  company?: string;
  /** On the page of a company. */
  company_id?: string;
  location?: string;
  industry?: string;
  employment_type?: string[];
  experience_level?: string[];
  education_level?: string[];
  work_arrangement?: string[];
  salary_min?: number;
  salary_max?: number;
  days_ago?: number;
  sort_by?: 'relevance' | 'posted_date' | 'salary_max' | 'salary_min';
}

export type SavedSearchFilters = Omit<JobFilters, 'company_id' | 'days_ago' | 'sort_by'>;

export interface SavedSearch {
  id: string;
  filters: SavedSearchFilters;
  created_at: string;
}

export interface Job {
  id: string;
  title: string;
  description: string;
  requirements: string[];
  responsibilities: string[];
  /** To answer when applying. Missing in jobs that an older version kept on the phone. */
  questions?: string[];
  employment_type: string;
  experience_level: string;
  salary_min: number | null;
  salary_max: number | null;
  currency: string;
  location: string | null;
  is_remote: boolean;
  region: string | null;
  work_arrangement: string;
  education_level: string | null;
  vacancies: number;
  industry: string | null;
  is_open: boolean;
  company_id: string;
  posted_by_id: string | null;
  company: CompanyBrief;
  status: string;
  application_deadline: string | null;
  posted_date: string | null;
  closing_date: string | null;
  views_count: number;
  applications_count: number;
  is_featured: boolean;
  category?: string | null;
  tags?: string[];
}

export type ApplicationStatus =
  | 'applied'
  | 'viewed'
  | 'shortlisted'
  | 'interviewed'
  | 'offered'
  | 'hired'
  | 'rejected'
  | 'withdrawn';

export interface ApplicationJobBrief {
  id: string;
  title: string;
  employment_type: string;
  location: string | null;
  is_remote: boolean;
  company_name: string;
  company_logo_url: string | null;
  is_open: boolean;
}

export interface Answer {
  question: string;
  answer: string;
}

export interface Application {
  id: string;
  job_id: string;
  applicant_id: string;
  status: ApplicationStatus;
  cover_letter: string | null;
  answers: Answer[];
  resume_file_name: string | null;
  source: string;
  applied_at: string;
  updated_at: string;
  viewed_at: string | null;
  interview_date: string | null;
  /** An address, a phone number or a link. */
  interview_place: string | null;
  /** When the applicant said that they will come. */
  interview_confirmed_at: string | null;
  /** From the employer, and not seen yet. */
  unread_messages: number;
  job: ApplicationJobBrief;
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

export interface MessagesResponse {
  items: ChatMessage[];
  can_write: boolean;
  is_blocked: boolean;
  page: number;
  has_next: boolean;
}

export interface MyApplicationsResponse {
  items: Application[];
  total: number;
  page: number;
  limit: number;
  pages: number;
  has_next: boolean;
  has_previous: boolean;
}

export interface SavedJobJobBrief {
  id: string;
  title: string;
  employment_type: string;
  location: string | null;
  is_remote: boolean;
  salary_min: number | null;
  salary_max: number | null;
  currency: string;
  company_name: string;
  company_logo_url: string | null;
  is_open: boolean;
  application_deadline?: string | null;
}

export interface SavedJobView {
  id: string;
  job_id: string;
  is_active: boolean;
  created_at: string;
  job: SavedJobJobBrief;
}

export interface SavedJobsListResponse {
  items: SavedJobView[];
  total: number;
  page: number;
  limit: number;
  pages: number;
  has_next: boolean;
  has_previous: boolean;
}

export interface SavedJobActionResponse {
  id: string | null;
  job_id: string;
  message: string;
}

export interface PickedFile {
  uri: string;
  name: string;
  size: number;
  mimeType: string | null;
  /** Only on the web, where a file cannot be sent by its address. */
  file?: Blob;
}

export interface ApplicationDetail extends Application {
  status_changes: { status: ApplicationStatus; changed_at: string }[];
}

export interface ApplicationsSummary {
  total: number;
  active: number;
  by_status: Partial<Record<ApplicationStatus, number>>;
}

export interface Education {
  institution: string;
  degree: string;
  field_of_study?: string | null;
  start_year?: number | null;
  end_year?: number | null;
}

/** Months are written as YYYY-MM. */
export interface WorkExperience {
  job_title: string;
  company: string;
  location?: string | null;
  start_date: string;
  end_date?: string | null;
  description?: string | null;
}

export interface LanguageSkill {
  name: string;
  proficiency: string;
}

export interface SeekerProfile {
  title: string | null;
  bio: string | null;
  skills: string[] | null;
  languages: LanguageSkill[] | null;
  experience_years: number | null;
  education: Education[] | null;
  work_experience: WorkExperience[] | null;
  city: string | null;
  profile_picture_url: string | null;
}

export type SeekerProfileUpdate = Partial<Omit<SeekerProfile, 'profile_picture_url'>>;

export interface ProfileCompleteness {
  completeness: number;
  missing_fields: string[];
}

export interface Resume {
  id: string;
  file_name: string;
  size_bytes: number;
  is_default: boolean;
  made_from_profile: boolean;
  created_at: string;
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  data: Partial<Record<'job_id' | 'application_id', string>>;
  read_at: string | null;
  created_at: string;
}

export interface NotificationsResponse {
  items: AppNotification[];
  unread: number;
  total: number;
  page: number;
  has_next: boolean;
}

export interface NotificationPreferences {
  application_updates: boolean;
  new_jobs: boolean;
  marketing: boolean;
  in_app: boolean;
}

export interface ReferenceData {
  regions: { name: string; cities: string[] }[];
  industries: string[];
  languages: string[];
}
