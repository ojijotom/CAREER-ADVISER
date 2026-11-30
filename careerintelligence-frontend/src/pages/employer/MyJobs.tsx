import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import {
  getEmployerVacancies,
  updateEmployerVacancyStatus,
  deleteEmployerVacancy,
  type EmployerVacancy,
  type EmployerVacancyStatus,
} from "../../api";

export default function MyJobs() {
  const { accessToken } = useAuth();
  const [jobs, setJobs] = useState<EmployerVacancy[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadJobs() {
      if (!accessToken) {
        setError("Please sign in again to view your jobs.");
        setLoading(false);
        return;
      }

      try {
        const data = await getEmployerVacancies(accessToken);
        if (!cancelled) setJobs(data);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to load your jobs.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadJobs();
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  async function changeStatus(
    vacancyId: number,
    status: EmployerVacancyStatus,
  ) {
    if (!accessToken) return;

    setBusyId(vacancyId);
    setError("");

    try {
      const updated = await updateEmployerVacancyStatus(
        accessToken,
        vacancyId,
        status,
      );
      setJobs((current) =>
        current.map((job) => job.id === vacancyId ? updated : job),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update vacancy.");
    } finally {
      setBusyId(null);
    }
  }

  async function removeVacancy(job: EmployerVacancy) {
    if (!accessToken) return;

    const confirmed = window.confirm(
      `Permanently delete "${job.title}"? This cannot be undone.`,
    );
    if (!confirmed) return;

    setBusyId(job.id);
    setError("");

    try {
      await deleteEmployerVacancy(accessToken, job.id);
      setJobs((current) => current.filter((item) => item.id !== job.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete vacancy.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">JOB MANAGEMENT</span>
          <h1>My Jobs</h1>
          <p>Create, monitor and manage your recruitment opportunities.</p>
        </div>
        <Link className="primary-button" to="/employer/post-job">
          + Post a Job
        </Link>
      </div>

      <section className="panel">
        {error && <p role="alert">{error}</p>}

        {loading ? (
          <p>Loading your vacancies...</p>
        ) : jobs.length === 0 ? (
          <div className="empty-state">
            <h2>No vacancies yet</h2>
            <p>Your posted jobs will appear here.</p>
            <Link className="primary-button" to="/employer/post-job">
              Post your first job
            </Link>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Job</th>
                  <th>Employment</th>
                  <th>Location</th>
                  <th>Closing Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => {
                  const busy = busyId === job.id;

                  return (
                    <tr key={job.id}>
                      <td><strong>{job.title}</strong></td>
                      <td>{job.employment_type.replaceAll("_", " ")}</td>
                      <td>{job.location || job.work_mode}</td>
                      <td>
                        {job.closing_date
                          ? new Date(job.closing_date).toLocaleDateString()
                          : "Not specified"}
                      </td>
                      <td>
                        <span className={`status ${job.status === "active" ? "active-status" : "draft-status"}`}>
                          {job.status}
                        </span>
                      </td>
                      <td>
                        <div className="job-actions">
                          {job.status === "active" && (
                            <>
                              <button
                                type="button"
                                disabled={busy || busyId !== null}
                                onClick={() => changeStatus(job.id, "paused")}
                              >
                                Pause
                              </button>
                              <button
                                type="button"
                                disabled={busy || busyId !== null}
                                onClick={() => changeStatus(job.id, "closed")}
                              >
                                Archive / Close
                              </button>
                            </>
                          )}

                          {job.status === "paused" && (
                            <>
                              <button
                                type="button"
                                disabled={busy || busyId !== null}
                                onClick={() => changeStatus(job.id, "active")}
                              >
                                Reactivate
                              </button>
                              <button
                                type="button"
                                disabled={busy || busyId !== null}
                                onClick={() => changeStatus(job.id, "closed")}
                              >
                                Archive / Close
                              </button>
                            </>
                          )}

                          {job.status === "draft" && (
                            <button
                              type="button"
                              disabled={busy || busyId !== null}
                              onClick={() => changeStatus(job.id, "active")}
                            >
                              Publish
                            </button>
                          )}

                          {job.status === "closed" && (
                            <button
                              type="button"
                              disabled={busy || busyId !== null}
                              onClick={() => changeStatus(job.id, "active")}
                            >
                              Reopen
                            </button>
                          )}

                          {(job.status === "draft" || job.status === "closed") && (
                            <button
                              type="button"
                              disabled={busy || busyId !== null}
                              onClick={() => removeVacancy(job)}
                            >
                              Delete
                            </button>
                          )}

                          {busy && <span>Saving...</span>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

