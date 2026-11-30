import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import {
  getEmployerApplications,
  getEmployerVacancies,
  type EmployerApplication,
  type EmployerVacancy,
} from "../../api";

export default function EmployerDashboard() {
  const { accessToken } = useAuth();

  const [jobs, setJobs] = useState<EmployerVacancy[]>([]);
  const [applications, setApplications] = useState<EmployerApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      if (!accessToken) {
        setError("Your session has expired. Please sign in again.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");

        const [vacancyData, applicationData] = await Promise.all([
          getEmployerVacancies(accessToken),
          getEmployerApplications(accessToken),
        ]);

        if (active) {
          setJobs(vacancyData);
          setApplications(applicationData);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load employer dashboard.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, [accessToken]);

  const activeJobs = jobs.filter((job) => job.status === "active").length;

  const shortlisted = applications.filter(
    (application) => application.status === "shortlisted",
  ).length;

  const interviews = applications.filter(
    (application) => application.status === "interview",
  ).length;

  const reviewed = applications.filter((application) =>
    ["reviewing", "shortlisted", "interview", "offered", "rejected"].includes(
      application.status,
    ),
  ).length;

  const recentJobs = [...jobs]
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime(),
    )
    .slice(0, 5);

  const recentApplications = [...applications]
    .sort(
      (a, b) =>
        new Date(b.applied_at).getTime() -
        new Date(a.applied_at).getTime(),
    )
    .slice(0, 5);

  const applicationCounts = applications.reduce<Record<number, number>>(
    (counts, application) => {
      counts[application.vacancy] =
        (counts[application.vacancy] || 0) + 1;
      return counts;
    },
    {},
  );

  function formatStatus(status: string) {
    return status.replaceAll("_", " ");
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">EMPLOYER DASHBOARD</span>
          <h1>Employer dashboard.</h1>
          <p>
            Monitor your vacancies and review applications submitted by
            candidates.
          </p>
        </div>
        <Link className="primary-button" to="/employer/post-job">
          + Post a Job
        </Link>
      </div>

      {loading && <p>Loading employer dashboard...</p>}

      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && (
        <>
          <section className="stats-grid">
            <div className="panel">
              <strong>{activeJobs}</strong>
              <span>Active jobs</span>
            </div>
            <div className="panel">
              <strong>{applications.length}</strong>
              <span>Total applications</span>
            </div>
            <div className="panel">
              <strong>{shortlisted}</strong>
              <span>Shortlisted</span>
            </div>
            <div className="panel">
              <strong>{interviews}</strong>
              <span>Interviews</span>
            </div>
          </section>

          <section className="dashboard-grid">
            <div className="panel large-panel">
              <div className="panel-heading">
                <div>
                  <h2>Recent Jobs</h2>
                  <p>Your latest posted vacancies.</p>
                </div>
                <Link to="/employer/jobs">View all</Link>
              </div>

              {recentJobs.length === 0 ? (
                <p>You have not posted any jobs yet.</p>
              ) : (
                <div className="job-list">
                  {recentJobs.map((job) => (
                    <div className="job-row" key={job.id}>
                      <div className="job-symbol">•</div>
                      <div className="job-main">
                        <strong>{job.title}</strong>
                        <span>
                          {job.industry} · {job.location}
                        </span>
                      </div>
                      <div className="job-applications">
                        <strong>{applicationCounts[job.id] || 0}</strong>
                        <span>applications</span>
                      </div>
                      <span className="status">
                        {formatStatus(job.status)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="panel">
              <div className="panel-heading">
                <div>
                  <h2>Hiring Snapshot</h2>
                  <p>Based on application statuses.</p>
                </div>
              </div>
              <div className="snapshot">
                <div className="snapshot-number">{reviewed}</div>
                <div className="snapshot-title">Reviewed applications</div>
                <p>
                  Applications moved beyond the submitted stage, based on
                  their current recorded status.
                </p>
              </div>
              <div className="mini-metrics">
                <div>
                  <strong>{shortlisted}</strong>
                  <span>Shortlisted</span>
                </div>
                <div>
                  <strong>{interviews}</strong>
                  <span>Interviews</span>
                </div>
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>Recent Applicants</h2>
                <p>Students who most recently applied to your vacancies.</p>
              </div>
              <Link to="/employer/applications">View applications</Link>
            </div>

            {recentApplications.length === 0 ? (
              <p>No applications have been received yet.</p>
            ) : (
              <div className="candidate-grid">
                {recentApplications.map((application) => (
                  <Link
                    className="candidate-card"
                    to="/employer/applications"
                    key={application.id}
                  >
                    <div className="candidate-header">
                      <div className="candidate-avatar">
                        {application.student_name
                          .trim()
                          .split(/\s+/)
                          .map((part) => part[0])
                          .join("")
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                      <div>
                        <strong>{application.student_name}</strong>
                        <span>{application.vacancy_title}</span>
                      </div>
                    </div>
                    <div className="candidate-gap">
                      <span>Application status</span>
                      <strong>{formatStatus(application.status)}</strong>
                    </div>
                    <small>
                      Applied{" "}
                      {new Date(application.applied_at).toLocaleDateString()}
                    </small>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
