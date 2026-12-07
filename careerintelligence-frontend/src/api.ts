import type { UserRole } from "./auth/AuthContext";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8001/api/"
).replace(/\/?$/, "/");

export interface CareerSkillRequirement {
  id: number;
  skill: number;
  skill_name: string;
  target_level: number;
  weight: string;
}

export interface Career {
  id: number;
  title: string;
  industry: string;
  description: string;
  education_level: string;
  skill_requirements: CareerSkillRequirement[];
}

export interface PublicUniversity {
  id: number;
  institution_name: string;
  institution_type: string;
  location: string;
}

export interface ApiUser {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: UserRole;
  phone_number: string | null;
}

export interface AuthTokens {
  access: string;
  refresh: string;
}

export interface AuthResponse {
  message: string;
  verification_required?: boolean;
  pending_verification?: boolean;
  email_sent?: boolean;
  email?: string;
  user: ApiUser;
  tokens?: AuthTokens;
}

export interface EmailVerificationResponse {
  message: string;
  email_verified: boolean;
  pending_approval?: boolean;
  user: ApiUser;
  tokens?: AuthTokens;
}

export interface LoginResponse {
  access: string;
  refresh: string;
}

function getErrorMessage(data: unknown): string {
  if (typeof data === "string") return data;

  if (Array.isArray(data)) {
    return data.map(getErrorMessage).join(" ");
  }

  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;

    if (typeof record.detail === "string") return record.detail;
    if (typeof record.message === "string") return record.message;

    return Object.entries(record)
      .map(([key, value]) => `${key}: ${getErrorMessage(value)}`)
      .join(" | ");
  }

  return "Something went wrong. Please try again.";
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });
  } catch {
    throw new Error(
      "Cannot connect to the backend. Make sure the Django server is running on port 8001.",
    );
  }

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(getErrorMessage(data) || `Request failed (${response.status}).`);
  }

  return data as T;
}

export function registerAccount(
  payload: Record<string, string | number>,
): Promise<AuthResponse> {
  return request<AuthResponse>("auth/register/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function loginAccount(
  username: string,
  password: string,
): Promise<LoginResponse> {
  return request<LoginResponse>("auth/login/", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export function verifyEmailOTP(
  email: string,
  otp: string,
): Promise<EmailVerificationResponse> {
  return request<EmailVerificationResponse>("auth/verify-email/", {
    method: "POST",
    body: JSON.stringify({ email, otp }),
  });
}

export function resendEmailOTP(
  email: string,
): Promise<{ message: string }> {
  return request<{ message: string }>("auth/resend-verification/", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}
export function requestPasswordReset(
  email: string,
): Promise<{ message: string }> {
  return request<{ message: string }>("auth/password-reset/", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function confirmPasswordReset(payload: {
  uid: string;
  token: string;
  new_password: string;
  confirm_password: string;
}): Promise<{ message: string }> {
  return request<{ message: string }>("auth/password-reset/confirm/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
export function getCurrentUser(accessToken: string): Promise<ApiUser> {
  return request<ApiUser>("auth/me/", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

export function getPublicCareers(): Promise<Career[]> {
  return request<Career[]>("careers/", {
    method: "GET",
  });
}

export function getPublicUniversities(): Promise<PublicUniversity[]> {
  return request<PublicUniversity[]>("universities/", {
    method: "GET",
  });
}

export const api = {
  async getStatus() {
    return request<Record<string, unknown>>("");
  },
};

export interface StudentProfileData {
  id: number;
  university: number | null;
  programme: string;
  education_level: string;
  graduation_year: number | null;
  experience_years: string | null;
  interests: string[];
  location: string;
  bio: string;
}

export interface StudentProfileUpdateResponse {
  message: string;
  profile: StudentProfileData;
}

export function getStudentProfile(
  accessToken: string,
): Promise<StudentProfileData> {
  return request<StudentProfileData>("student/profile/", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

export function updateStudentProfile(
  accessToken: string,
  payload: Partial<Omit<StudentProfileData, "id">>,
): Promise<StudentProfileUpdateResponse> {
  return request<StudentProfileUpdateResponse>("student/profile/", {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });
}

export interface StudentDocument {
  id: number;
  document_type: "cv" | "transcript" | "certificate" | "other";
  original_filename: string;
  mime_type: string;
  size_bytes: number | null;
  extraction_status: "pending" | "processing" | "completed" | "failed";
  review_status: "pending" | "reviewed" | "verified" | "rejected";
  uploaded_at: string;
}

export interface StudentDocumentUploadResponse {
  message: string;
  document: StudentDocument;
}

async function documentRequest<T>(
  endpoint: string,
  accessToken: string,
  options: RequestInit = {},
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...options.headers,
      },
    });
  } catch {
    throw new Error(
      "Cannot connect to Django. Make sure the backend is running on port 8001.",
    );
  }

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      getErrorMessage(data) || `Document request failed (${response.status}).`,
    );
  }

  return data as T;
}

export function getStudentDocuments(
  accessToken: string,
): Promise<StudentDocument[]> {
  return documentRequest<StudentDocument[]>(
    "student/documents/",
    accessToken,
  );
}

export function uploadStudentDocument(
  accessToken: string,
  file: File,
  documentType: StudentDocument["document_type"],
): Promise<StudentDocumentUploadResponse> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("document_type", documentType);

  return documentRequest<StudentDocumentUploadResponse>(
    "student/documents/",
    accessToken,
    {
      method: "POST",
      body: formData,
    },
  );
}

export interface StudentDashboardSkill {
  id: number;
  name: string;
  category: string;
  level: number | null;
  verified: boolean;
  source: string;
  evidence_description: string;
}

export interface StudentDashboardData {
  student: {
    id: number;
    first_name: string;
    last_name: string;
    username: string;
    email: string;
    programme: string;
    education_level: string;
    graduation_year: number | null;
    university: string | null;
  };
  statistics: {
    skills_count: number;
    assessed_skills_count: number;
    average_skill_level: number | null;
    documents_count: number;
    verified_documents_count: number;
    applications_count: number;
    active_vacancies_count: number;
  };
  skills: StudentDashboardSkill[];
  applications: {
    id: number;
    job_title: string;
    company: string;
    status: string;
    applied_at: string;
  }[];
  vacancies: {
    id: number;
    title: string;
    company: string;
    location: string;
    employment_type: string;
    work_mode: string;
    closing_date: string | null;
  }[];
  career_analyses: {
    id: number;
    analysis_type: string;
    career: string | null;
    result: Record<string, unknown>;
    created_at: string;
  }[];
}

export function getStudentDashboard(
  accessToken: string,
): Promise<StudentDashboardData> {
  return request<StudentDashboardData>("student/dashboard/", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

export interface StudentSkill {
  id: number;
  skill: number;
  skill_name: string;
skill_category: string;
  level: number | null;
  verified: boolean;
  source: string;
  evidence_description: string;
  created_at: string;
  updated_at: string;
}

export function getStudentSkills(accessToken: string): Promise<StudentSkill[]> {
  return request<StudentSkill[]>("student/skills/", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}
export type ApplicationStatus =
  | "submitted"
  | "reviewing"
  | "shortlisted"
  | "interview"
  | "offered"
  | "rejected"
  | "withdrawn";

export interface EmployerApplication {
  id: number;
  vacancy: number;
  vacancy_title: string;
  student: number;
  student_name: string;
  status: ApplicationStatus;
  cover_letter: string;
  applied_at: string;
  updated_at: string;
}

export function getEmployerApplications(
  accessToken: string,
): Promise<EmployerApplication[]> {
  return request<EmployerApplication[]>("employer/applications/", {
    method: "GET",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export function updateEmployerApplicationStatus(
  accessToken: string,
  applicationId: number,
  status: ApplicationStatus,
): Promise<EmployerApplication> {
  return request<EmployerApplication>(
    `employer/applications/${applicationId}/`,
    {
      method: "PATCH",
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ status }),
    },
  );
}


export interface EmployerVacancy {
  id: number;
  title: string;
  description: string;
  industry: string;
  location: string;
  employment_type: string;
  work_mode: string;
  status: "draft" | "active" | "paused" | "closed" | "expired";
  education_level: string;
  minimum_experience_years: number;
  closing_date: string | null;
  posted_at: string;
  created_at: string;
}

export async function getEmployerVacancies(
  accessToken: string,
): Promise<EmployerVacancy[]> {
  const data = await request<
    EmployerVacancy[] | { results: EmployerVacancy[] }
  >("employer/vacancies/", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  return Array.isArray(data) ? data : data.results;
}

export interface CreateEmployerVacancyData {
  title: string;
  description: string;
  industry: string;
  location: string;
  employment_type: string;
  work_mode: string;
  status: "draft" | "active";
  education_level: string;
  minimum_experience_years: number;
  closing_date: string | null;
}

export async function createEmployerVacancy(
  accessToken: string,
  vacancy: CreateEmployerVacancyData,
): Promise<EmployerVacancy> {
  return request<EmployerVacancy>("employer/vacancies/", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(vacancy),
  });
}


export interface EmployerProfile {
  id: number;
  company_name: string;
  industry: string;
  website: string;
  description: string;
  location: string;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
}

export type UpdateEmployerProfileData = Pick<
  EmployerProfile,
  "company_name" | "industry" | "website" | "description" | "location"
>;

export function getEmployerProfile(
  accessToken: string,
): Promise<EmployerProfile> {
  return request<EmployerProfile>("employer/profile/", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

export function updateEmployerProfile(
  accessToken: string,
  profile: UpdateEmployerProfileData,
): Promise<EmployerProfile> {
  return request<EmployerProfile>("employer/profile/", {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(profile),
  });
}


export type EmployerVacancyStatus = "draft" | "active" | "paused" | "closed";

export function updateEmployerVacancyStatus(
  accessToken: string,
  vacancyId: number,
  status: EmployerVacancyStatus,
): Promise<EmployerVacancy> {
  return request<EmployerVacancy>(`employer/vacancies/${vacancyId}/`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ status }),
  });
}

export function deleteEmployerVacancy(
  accessToken: string,
  vacancyId: number,
): Promise<void> {
  return request<void>(`employer/vacancies/${vacancyId}/`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

export interface PublicVacancy {
  id: number;
  title: string;
  company: string;
  description: string;
  industry: string;
  location: string;
  employment_type: string;
  work_mode: string;
  status: string;
  education_level: string;
  minimum_experience_years: number;
  posted_at: string;
  closing_date: string | null;
  created_at: string;
  skill_requirements: {
    id: number;
    skill: number;
    skill_name: string;
    minimum_level?: number;
    required_level?: number;
  }[];
}

export interface CatalogueSkill {
  id: number;
  name: string;
  category: string;
  description: string;
}

export function getPublicVacancies(): Promise<PublicVacancy[]> {
  return request<PublicVacancy[]>("student/vacancies/");
}

export function getPublicSkillCatalogue(): Promise<CatalogueSkill[]> {
  return request<CatalogueSkill[]>("skills/");
}

export interface SkillDiscovery {
  id: number;
  name: string;
  category: string;
  aliases: string[];
  review_status: "pending" | "approved" | "rejected" | "merged";
  occurrence_count: number;
  created_at: string;
  approved_skill_id: number | null;
}

export type SkillDiscoveryAction = "approve" | "reject" | "merge";

export function getSkillDiscoveries(
  accessToken: string,
  reviewStatus = "pending",
): Promise<SkillDiscovery[]> {
  return documentRequest<SkillDiscovery[]>(
    `university/skill-discoveries/?status=${encodeURIComponent(reviewStatus)}`,
    accessToken,
  );
}

export function reviewSkillDiscovery(
  accessToken: string,
  id: number,
  action: SkillDiscoveryAction,
  targetSkillId?: number,
): Promise<{
  message: string;
  id: number;
  name: string;
  review_status: string;
  approved_skill_id: number | null;
}> {
  return documentRequest(
    `university/skill-discoveries/${id}/`,
    accessToken,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        action,
        ...(targetSkillId ? { target_skill_id: targetSkillId } : {}),
      }),
    },
  );
}

export interface UniversityAnalyticsGroup {
  label: string;
  count: number;
}

export interface UniversityAnalyticsData {
  summary: {
    total_students: number;
    total_skill_records: number;
    verified_skills: number;
    unverified_skills: number;
    total_documents: number;
    total_applications: number;
    total_analyses: number;
    total_skill_discoveries: number;
  };
  students_by_programme: UniversityAnalyticsGroup[];
  students_by_education_level: UniversityAnalyticsGroup[];
  students_by_graduation_year: UniversityAnalyticsGroup[];
  skills_by_category: UniversityAnalyticsGroup[];
  skills_by_source: UniversityAnalyticsGroup[];
  skill_verification: UniversityAnalyticsGroup[];
  documents_by_extraction_status: UniversityAnalyticsGroup[];
  documents_by_review_status: UniversityAnalyticsGroup[];
  applications_by_status: UniversityAnalyticsGroup[];
  analyses_by_type: UniversityAnalyticsGroup[];
  analyses_by_status: UniversityAnalyticsGroup[];
  discoveries_by_status: UniversityAnalyticsGroup[];
}

export function getUniversityAnalytics(
  accessToken: string,
): Promise<UniversityAnalyticsData> {
  return documentRequest<UniversityAnalyticsData>(
    "university/analytics/",
    accessToken,
  );
}
export interface UniversityStudent {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  programme: string;
  education_level: string;
  graduation_year: number | null;
  location: string;
}

export function getUniversityStudents(
  accessToken: string,
): Promise<UniversityStudent[]> {
  return documentRequest<UniversityStudent[]>(
    "university/students/",
    accessToken,
  );
}


export interface SkillGapItem {
  skill: string;
  current_level: number | null;
  target_level: number;
  gap: number | null;
  priority_weight: number;
  priority_score: number | null;
  estimated_priority: number | null;
  priority_basis: "measured_gap" | "estimated_not_assessed";
  verified: boolean;
  status: "needs_improvement" | "target_reached" | "not_assessed";
}

export interface CareerSkillGapAnalysis {
  total_required_skills: number;
  skills_requiring_improvement: number;
  skills_at_target: number;
  skills_not_assessed: number;
  gaps: SkillGapItem[];
}

export interface LearningRecommendation {
  skill: string;
  recommendation_type: "learning" | "assessment";
  priority: number | null;
  priority_basis: string;
  current_level: number | null;
  target_level: number;
  actions: string[];
  suggested_project: string;
  explanation: string;
}

export interface CareerGuidanceResult {
  career_id: number;
  career_title: string;
  compatibility_score: number | null;
  components: Record<string, number>;
  skill_analysis: {
    score: number | null;
    matched_skills: unknown[];
    missing_skills: unknown[];
    unassessed_skills: unknown[];
    total_requirements: number;
    assessed_requirements: number;
    completeness: number;
  };
  data_completeness: number;
  data_completeness_by_section: Record<string, number>;
  industry: string;
  description: string;
  skill_gaps: CareerSkillGapAnalysis;
  learning_recommendations: LearningRecommendation[];
}

export interface CareerGuidanceResponse {
  student_summary: {
    programme: string;
    education_level: string;
    graduation_year: number | null;
    experience_years: string | null;
    interests: string[];
    skills: {
      name: string;
      level: number | null;
      verified: boolean;
      source: string;
    }[];
  };
  career_results: CareerGuidanceResult[];
  guidance: string;
}

export function getStudentCareerGuidance(
  accessToken: string,
): Promise<CareerGuidanceResponse> {
  return request<CareerGuidanceResponse>("student/career-guidance/", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

export interface StudentApplication {
  id: number;
  vacancy: number;
  vacancy_title: string;
  company_name: string;
  status: ApplicationStatus;
  cover_letter: string;
  applied_at: string;
  updated_at: string;
}

export function getStudentApplications(
  accessToken: string,
): Promise<StudentApplication[]> {
  return request<StudentApplication[]>("student/applications/", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

export function submitStudentApplication(
  accessToken: string,
  vacancyId: number,
  coverLetter = "",
): Promise<StudentApplication> {
  return request<StudentApplication>("student/applications/", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      vacancy: vacancyId,
      cover_letter: coverLetter,
    }),
  });
}

export interface StudentNotification {
  id: number;
  title: string;
  message: string;
  application: number | null;
  is_read: boolean;
  created_at: string;
}

export function getStudentNotifications(
  accessToken: string,
): Promise<StudentNotification[]> {
  return request<StudentNotification[]>("student/notifications/", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

export function markStudentNotificationAsRead(
  accessToken: string,
  notificationId: number,
): Promise<StudentNotification> {
  return request<StudentNotification>(
    `student/notifications/${notificationId}/`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({}),
    },
  );
}


export function updateStudentSkill(
  accessToken: string,
  skillId: number,
  data: {
    level: number | null;
    evidence_description: string;
  },
): Promise<{ message: string; skill: StudentSkill }> {
  return request<{ message: string; skill: StudentSkill }>(
    `student/skills/${skillId}/`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    },
  );
}



