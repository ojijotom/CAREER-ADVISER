import { useEffect, useState } from "react";
import {
  getEmployerApplications,
  updateEmployerApplicationStatus,
  type ApplicationStatus,
  type EmployerApplication,
} from "../../api";
import { useAuth } from "../../auth/AuthContext";

const statusLabels: Record<ApplicationStatus, string> = {
  submitted: "Submitted",
  reviewing: "Reviewing",
  shortlisted: "Shortlisted",
  interview: "Interview",
  offered: "Offered",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

const employerStatuses: ApplicationStatus[] = [
  "submitted",
  "reviewing",
  "shortlisted",
  "interview",
  "offered",
  "rejected",
];

function formatDate(value: string) {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString();
}

export default function Applications() {
  const { accessToken } = useAuth();

  const [applications, setApplications] = useState<EmployerApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadApplications() {
      if (!accessToken) {
        setError("Please sign in again to view applications.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const data = await getEmployerApplications(accessToken);

        if (!cancelled) {
          setApplications(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load applications.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadApplications();

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  async function handleStatusChange(
    applicationId: number,
    nextStatus: ApplicationStatus,
  ) {
    if (!accessToken) return;

    setUpdatingId(applicationId);
    setError("");

    try {
      const updated = await updateEmployerApplicationStatus(
        accessToken,
        applicationId,
        nextStatus,
      );

      setApplications((current) =>
        current.map((application) =>
          application.id === applicationId ? updated : application,
        ),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not update the application status.",
      );
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">RECRUITMENT PIPELINE</span>
          <h1>Applications</h1>
          <p>Review candidates who have applied to your vacancies.</p>
        </div>
      </div>

      <section className="panel">
        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}

        {loading ? (
          <p>Loading applications...</p>
        ) : applications.length === 0 ? (
          <div className="empty-state">
            <h2>No applications yet</h2>
            <p>
              Applications submitted for your active vacancies will appear
              here.
            </p>
          </div>
        ) : (
          <div className="pipeline">
            {applications.map((application) => {
              const name = application.student_name || "Student";

              return (
                <div className="application-row" key={application.id}>
                  <div className="candidate-avatar small">
                    {name
                      .split(" ")
                      .filter(Boolean)
                      .map((part) => part[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>

                  <div className="application-main">
                    <strong>{name}</strong>
                    <span>{application.vacancy_title}</span>
                    <span>Applied: {formatDate(application.applied_at)}</span>
                  </div>

                  <span
                    className={`status ${
                      application.status === "shortlisted" ||
                      application.status === "interview" ||
                      application.status === "offered"
                        ? "active-status"
                        : "draft-status"
                    }`}
                  >
                    {statusLabels[application.status] ?? application.status}
                  </span>

                  <select
                    className="table-action"
                    aria-label={`Update status for ${name}`}
                    value={application.status}
                    disabled={updatingId === application.id}
                    onChange={(event) =>
                      handleStatusChange(
                        application.id,
                        event.target.value as ApplicationStatus,
                      )
                    }
                  >
                    {!employerStatuses.includes(application.status) && (
                      <option value={application.status}>
                        {statusLabels[application.status]}
                      </option>
                    )}

                    {employerStatuses.map((status) => (
                      <option key={status} value={status}>
                        {statusLabels[status]}
                      </option>
                    ))}
                  </select>

                  {updatingId === application.id && (
                    <span>Saving...</span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
