import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import {
  getUniversityAnalytics,
  type UniversityAnalyticsData,
  type UniversityAnalyticsGroup,
} from "../../api";
import { useAuth } from "../../auth/AuthContext";

interface AnalyticsPanelProps {
  title: string;
  description: string;
  data: UniversityAnalyticsGroup[];
}

function AnalyticsPanel({
  title,
  description,
  data,
}: AnalyticsPanelProps) {
  return (
    <section className="card university-analytics-panel">
      <div className="university-analytics-panel-heading">
        <h3>{title}</h3>
        <p>{description}</p>
      </div>

      {data.length === 0 ? (
        <div className="university-chart-empty">
          <p>No data recorded yet.</p>
        </div>
      ) : (
        <>
          <div
            className="university-chart"
            role="img"
            aria-label={`${title} bar chart. ${data
              .map((item) => `${item.label}: ${item.count}`)
              .join("; ")}`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                margin={{ top: 12, right: 12, left: 0, bottom: 65 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  interval={0}
                  angle={-30}
                  textAnchor="end"
                  height={75}
                  tick={{ fontSize: 11 }}
                />
                <YAxis
                  allowDecimals={false}
                  width={42}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip />
                <Bar
                  dataKey="count"
                  name="Records"
                  fill="#3155d9"
                  radius={[5, 5, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <details className="university-chart-data">
            <summary>View chart data as a list</summary>
            <ul>
              {data.map((item) => (
                <li key={item.label}>
                  <span>{item.label}</span>
                  <strong>{item.count}</strong>
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </section>
  );
}

export default function UniversityDashboard() {
  const { accessToken } = useAuth();

  const [analytics, setAnalytics] =
    useState<UniversityAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadAnalytics() {
      if (!accessToken) {
        setAnalytics(null);
        setError("Your session has expired. Please sign in again.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const result = await getUniversityAnalytics(accessToken);

        if (active) {
          setAnalytics(result);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load university analytics. Please try again.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadAnalytics();

    return () => {
      active = false;
    };
  }, [accessToken, reloadKey]);

  const summary = analytics?.summary;

  const metrics = [
    {
      label: "Registered students",
      value: summary?.total_students ?? 0,
      description: "Students associated with your institution",
    },
    {
      label: "Skill records",
      value: summary?.total_skill_records ?? 0,
      description: "Student skill records in the system",
    },
    {
      label: "Verified skills",
      value: summary?.verified_skills ?? 0,
      description: "Skills with verified status",
    },
    {
      label: "Uploaded documents",
      value: summary?.total_documents ?? 0,
      description: "Student documents recorded",
    },
    {
      label: "Job applications",
      value: summary?.total_applications ?? 0,
      description: "Applications recorded for students",
    },
    {
      label: "Intelligence analyses",
      value: summary?.total_analyses ?? 0,
      description: "Career and job analyses recorded",
    },
    {
      label: "Skill discoveries",
      value: summary?.total_skill_discoveries ?? 0,
      description: "Candidate skills identified from documents",
    },
  ];

  return (
    <div
      className="page university-dashboard"
      aria-busy={loading}
    >
      <div className="page-header">
        <div>
          <span className="eyebrow">UNIVERSITY / CAREER ADVISER</span>
          <h1>Career Services Dashboard</h1>
          <p>
            Monitor student records, skills, documents and career activity
            using data recorded by your institution.
          </p>
        </div>

        <div className="university-dashboard-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={() => setReloadKey((value) => value + 1)}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "Refresh analytics"}
          </button>
          <Link
            className="primary-button"
            to="/university/skill-discovery"
          >
            Review discovered skills
          </Link>
        </div>
      </div>

      {error && (
        <section className="card university-dashboard-error" role="alert">
          <h2>Unable to load analytics</h2>
          <p>{error}</p>
          <button
            type="button"
            className="primary-button"
            onClick={() => setReloadKey((value) => value + 1)}
            disabled={loading}
          >
            Try again
          </button>
        </section>
      )}

      {loading && !analytics ? (
        <section className="card">
          <p>Loading university analytics...</p>
        </section>
      ) : !error && analytics ? (
        <>
          <section className="university-dashboard-section">
            <div className="university-dashboard-section-heading">
              <div>
                <span className="eyebrow">INSTITUTIONAL OVERVIEW</span>
                <h2>Recorded activity</h2>
                <p>
                  Summary figures are based on records currently available
                  to your institution.
                </p>
              </div>
            </div>

            <div className="university-metrics-grid">
              {metrics.map((metric) => (
                <article className="stat-card" key={metric.label}>
                  <span>{metric.label}</span>
                  <strong>{metric.value.toLocaleString()}</strong>
                  <p>{metric.description}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="university-dashboard-section">
            <div className="university-dashboard-section-heading">
              <div>
                <span className="eyebrow">STUDENT PROFILE DATA</span>
                <h2>Student population</h2>
                <p>
                  Distribution of registered students across programmes,
                  education levels and graduation years.
                </p>
              </div>
            </div>

            <div className="university-analytics-grid">
              <AnalyticsPanel
                title="Students by programme"
                description="Registered students grouped by academic programme."
                data={analytics.students_by_programme}
              />
              <AnalyticsPanel
                title="Students by education level"
                description="Student records grouped by education level."
                data={analytics.students_by_education_level}
              />
              <AnalyticsPanel
                title="Students by graduation year"
                description="Student records grouped by expected or recorded graduation year."
                data={analytics.students_by_graduation_year}
              />
            </div>
          </section>

          <section className="university-dashboard-section">
            <div className="university-dashboard-section-heading">
              <div>
                <span className="eyebrow">SKILLS INTELLIGENCE</span>
                <h2>Student skills</h2>
                <p>
                  Recorded skill categories, evidence sources and
                  verification status.
                </p>
              </div>
            </div>

            <div className="university-analytics-grid">
              <AnalyticsPanel
                title="Skills by category"
                description="Student skill records grouped by category."
                data={analytics.skills_by_category}
              />
              <AnalyticsPanel
                title="Skills by evidence source"
                description="How student skill records were obtained."
                data={analytics.skills_by_source}
              />
              <AnalyticsPanel
                title="Skill verification"
                description="Distribution of verified and unverified skill records."
                data={analytics.skill_verification}
              />
            </div>
          </section>

          <section className="university-dashboard-section">
            <div className="university-dashboard-section-heading">
              <div>
                <span className="eyebrow">DOCUMENTS AND CAREER ACTIVITY</span>
                <h2>Processing and activity</h2>
                <p>
                  Document processing, review activity, job applications
                  and intelligence analysis records.
                </p>
              </div>
            </div>

            <div className="university-analytics-grid">
              <AnalyticsPanel
                title="Document extraction status"
                description="Status of text extraction from uploaded documents."
                data={analytics.documents_by_extraction_status}
              />
              <AnalyticsPanel
                title="Document review status"
                description="Review progress for uploaded student documents."
                data={analytics.documents_by_review_status}
              />
              <AnalyticsPanel
                title="Job applications by status"
                description="Recorded student applications grouped by status."
                data={analytics.applications_by_status}
              />
              <AnalyticsPanel
                title="Analyses by type"
                description="Career guidance and job-related analysis categories."
                data={analytics.analyses_by_type}
              />
              <AnalyticsPanel
                title="Analyses by status"
                description="Processing status of intelligence analyses."
                data={analytics.analyses_by_status}
              />
              <AnalyticsPanel
                title="Skill discoveries by status"
                description="Review status of skills discovered in student documents."
                data={analytics.discoveries_by_status}
              />
            </div>
          </section>

          <section className="card university-curriculum-note">
            <span className="eyebrow">CURRICULUM INTELLIGENCE</span>
            <h2>Programme and industry alignment</h2>
            <p>
              Curriculum-to-industry alignment is not yet available.
              It requires programme learning-outcome data and verified
              employer skill-demand data before meaningful comparisons
              can be displayed.
            </p>
          </section>
        </>
      ) : null}

      {!loading && !error && !analytics && (
        <section className="card">
          <p>No university analytics are available.</p>
        </section>
      )}
    </div>
  );
}
