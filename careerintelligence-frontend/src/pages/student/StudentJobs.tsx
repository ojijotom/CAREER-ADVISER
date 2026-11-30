import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  getPublicVacancies,
  getStudentApplications,
  submitStudentApplication,
  type PublicVacancy,
  type StudentApplication,
} from "../../api";
import { useAuth } from "../../auth/AuthContext";
import { useToast } from "../../components/ToastProvider";

export default function StudentJobs() {
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const [jobs, setJobs] = useState<PublicVacancy[]>([]);
  const [applications, setApplications] = useState<StudentApplication[]>([]);
  const [coverLetters, setCoverLetters] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!accessToken) {
      setError("Your session has expired. Please sign in again.");
      setLoading(false);
      return;
    }

    Promise.all([
      getPublicVacancies(),
      getStudentApplications(accessToken),
    ])
      .then(([vacancies, studentApplications]) => {
        setJobs(vacancies);
        setApplications(studentApplications);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [accessToken]);

  async function handleApply(vacancyId: number) {
    if (!accessToken) {
      setError("Please sign in again to apply.");
      return;
    }

    setError("");
    setSubmitting(vacancyId);

    try {
      const application = await submitStudentApplication(
        accessToken,
        vacancyId,
        coverLetters[vacancyId] || "",
      );

      setApplications((current) => [application, ...current]);
      showToast("Your application was submitted successfully.", "success");
      setCoverLetters((current) => ({ ...current, [vacancyId]: "" }));
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Application failed.", "error");
    } finally {
      setSubmitting(null);
    }
  }

  function applicationFor(vacancyId: number) {
    return applications.find((application) => application.vacancy === vacancyId);
  }

  if (loading) {
    return <div className="page"><p>Loading jobs and applications...</p></div>;
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">STUDENT CAREER SERVICES</span>
          <h1>Jobs and applications</h1>
          <p>Explore opportunities, apply for vacancies and track your applications.</p>
        </div>
      </div>

      {error && <div className="card"><p role="alert">{error}</p></div>}

      <section>
        <h2>My applications ({applications.length})</h2>
        {applications.length === 0 ? (
          <div className="card">
            <p>You have not applied for any jobs yet.</p>
          </div>
        ) : (
          <div className="job-list">
            {applications.map((application) => (
              <article className="card" key={application.id}>
                <h3>{application.vacancy_title}</h3>
                <p>{application.company_name}</p>
                <p>
                  Status: <strong>{application.status.replace(/_/g, " ")}</strong>
                </p>
                <p>Applied: {new Date(application.applied_at).toLocaleDateString()}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2>Available opportunities ({jobs.length})</h2>
        {jobs.length === 0 ? (
          <div className="card"><p>There are currently no published vacancies.</p></div>
        ) : (
          <div className="job-list">
            {jobs.map((job) => {
              const existingApplication = applicationFor(job.id);

              return (
                <article className="card job-card" key={job.id}>
                  <div className="job-company-logo">
                    {job.company?.charAt(0)?.toUpperCase() || "C"}
                  </div>
                  <div className="job-main">
                    <h3>{job.title}</h3>
                    <p>{job.company} · {job.location}</p>
                    <p>
                      {job.employment_type.replace(/_/g, " ")} ·{" "}
                      {job.work_mode.replace(/_/g, " ")}
                    </p>
                    <div className="skill-chips">
                      {job.skill_requirements.slice(0, 5).map((skill) => (
                        <span key={skill.id}>{skill.skill_name}</span>
                      ))}
                    </div>
                    <Link to={`/jobs/${job.id}`} className="text-link">
                      View opportunity
                    </Link>

                    {existingApplication ? (
                      <p>
                        <strong>Application submitted</strong> —{" "}
                        {existingApplication.status.replace(/_/g, " ")}
                      </p>
                    ) : (
                      <div className="job-apply-form">
                        <label htmlFor={`cover-letter-${job.id}`}>
                          Cover letter (optional)
                        </label>
                        <textarea
                          id={`cover-letter-${job.id}`}
                          rows={3}
                          placeholder="Introduce yourself and explain your interest in this opportunity..."
                          value={coverLetters[job.id] || ""}
                          onChange={(event) =>
                            setCoverLetters((current) => ({
                              ...current,
                              [job.id]: event.target.value,
                            }))
                          }
                        />
                        <button
                          type="button"
                          disabled={submitting !== null}
                          onClick={() => handleApply(job.id)}
                        >
                          {submitting === job.id ? "Submitting..." : "Apply now"}
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}





