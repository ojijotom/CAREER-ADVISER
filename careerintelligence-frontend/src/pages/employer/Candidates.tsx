import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import {
  getEmployerApplications,
  type EmployerApplication,
} from "../../api";

export default function Candidates() {
  const { accessToken } = useAuth();

  const [applications, setApplications] = useState<EmployerApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedRole, setSelectedRole] = useState("all");
  const [sortOrder, setSortOrder] = useState("newest");

  useEffect(() => {
    let active = true;

    async function loadApplications() {
      if (!accessToken) {
        setError("Your session has expired. Please sign in again.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");

        const data = await getEmployerApplications(accessToken);

        if (active) {
          setApplications(data);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load applicants.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadApplications();

    return () => {
      active = false;
    };
  }, [accessToken]);

  const roles = Array.from(
    new Set(applications.map((application) => application.vacancy_title)),
  ).sort();

  const filteredApplications = applications
    .filter((application) => {
      const matchesSearch =
        application.student_name.toLowerCase().includes(search.toLowerCase()) ||
        application.vacancy_title.toLowerCase().includes(search.toLowerCase());

      const matchesRole =
        selectedRole === "all" ||
        application.vacancy_title === selectedRole;

      return matchesSearch && matchesRole;
    })
    .sort((a, b) => {
      if (sortOrder === "newest") {
        return (
          new Date(b.applied_at).getTime() -
          new Date(a.applied_at).getTime()
        );
      }

      return (
        new Date(a.applied_at).getTime() -
        new Date(b.applied_at).getTime()
      );
    });

  function getInitials(name: string) {
    return name
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  }

  function formatStatus(status: string) {
    return status.replaceAll("_", " ");
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">SKILLS-FIRST TALENT</span>
          <h1>Candidates</h1>
          <p>
            Review students who have actually applied to your vacancies.
          </p>
        </div>
      </div>

      <div className="filter-bar">
        <input
          type="search"
          placeholder="Search applicants or job titles..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <select
          value={selectedRole}
          onChange={(event) => setSelectedRole(event.target.value)}
        >
          <option value="all">All roles</option>
          {roles.map((role) => (
            <option value={role} key={role}>
              {role}
            </option>
          ))}
        </select>

        <select
          value={sortOrder}
          onChange={(event) => setSortOrder(event.target.value)}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
      </div>

      {loading && <p>Loading applicants...</p>}

      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && applications.length === 0 && (
        <div className="panel">
          <h2>No applicants yet</h2>
          <p>
            Applicants will appear here when students apply to your published
            vacancies.
          </p>
          <Link className="secondary-button" to="/employer/jobs">
            View your jobs
          </Link>
        </div>
      )}

      {!loading && !error && applications.length > 0 && (
        <>
          <p>
            Showing {filteredApplications.length} of {applications.length}{" "}
            applicants
          </p>

          {filteredApplications.length === 0 ? (
            <div className="panel">
              <p>No applicants match your search.</p>
            </div>
          ) : (
            <section className="candidate-list">
              {filteredApplications.map((application) => (
                <Link
                  className="candidate-list-card"
                  to="/employer/applications"
                  key={application.id}
                >
                  <div className="candidate-avatar">
                    {getInitials(application.student_name)}
                  </div>

                  <div className="candidate-details">
                    <strong>{application.student_name}</strong>
                    <span>{application.vacancy_title}</span>
                    <small>
                      Applied:{" "}
                      {new Date(application.applied_at).toLocaleDateString()}
                    </small>
                    <small>
                      Status: {formatStatus(application.status)}
                    </small>
                  </div>

                  <span className="secondary-button">
                    Review application
                  </span>
                </Link>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}
