import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  getPublicVacancies,
  getStudentApplications,
  submitStudentApplication,
  type PublicVacancy,
  type StudentApplication,
} from "../../api";
import { useAuth } from "../../auth/AuthContext";

export default function JobDetail() {
  const { jobId } = useParams();
  const { user, accessToken } = useAuth();

  const [job, setJob] = useState<PublicVacancy | null>(null);
  const [application, setApplication] = useState<StudentApplication | null>(null);
  const [coverLetter, setCoverLetter] = useState("");
  const [loading, setLoading] = useState(true);
  const [applicationLoading, setApplicationLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [applicationError, setApplicationError] = useState("");
  const [success, setSuccess] = useState("");

  const isStudent = user?.role === "student";

  useEffect(() => {
    let active = true;

    getPublicVacancies()
      .then((jobs) => {
        if (!active) return;

        const selected = jobs.find((item) => String(item.id) === jobId);

        if (!selected) {
          setError("This vacancy is unavailable or has already been closed.");
          return;
        }

        setJob(selected);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [jobId]);

  useEffect(() => {
    let active = true;

    if (!isStudent || !accessToken || !jobId) {
      setApplication(null);
      return;
    }

    setApplicationLoading(true);
    setApplicationError("");

    getStudentApplications(accessToken)
      .then((applications) => {
        if (!active) return;

        const existing = applications.find(
          (item) => String(item.vacancy) === jobId,
        );

        setApplication(existing || null);
      })
      .catch((err: Error) => {
        if (active) setApplicationError(err.message);
      })
      .finally(() => {
        if (active) setApplicationLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isStudent, accessToken, jobId]);

  async function handleApply() {
    if (!accessToken || !job) return;

    setSubmitting(true);
    setApplicationError("");
    setSuccess("");

    try {
      const submitted = await submitStudentApplication(
        accessToken,
        job.id,
        coverLetter,
      );

      setApplication(submitted);
      setCoverLetter("");
      setSuccess("Your application has been submitted successfully.");
    } catch (err) {
      setApplicationError(
        err instanceof Error ? err.message : "Unable to submit your application.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <div className="page"><p>Loading vacancy details...</p></div>;
  }

  if (error || !job) {
    return (
      <div className="page">
        <Link to="/jobs" className="back-link">? Back to opportunities</Link>
        <div className="card">
          <h2>Vacancy unavailable</h2>
          <p>{error || "This vacancy could not be found."}</p>
          <Link to="/jobs" className="text-link">Browse opportunities</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <Link to="/jobs" className="back-link">? Back to opportunities</Link>

      <div className="page-header">
        <div>
          <span className="eyebrow">JOB OPPORTUNITY</span>
          <h1>{job.title}</h1>
          <p>{job.company} · {job.location}</p>
        </div>
      </div>

      <div className="card">
        <h2>Opportunity overview</h2>
        <div className="stats-grid">
          <div>
            <strong>Employment type</strong>
            <p>{job.employment_type.replace(/_/g, " ")}</p>
          </div>
          <div>
            <strong>Work arrangement</strong>
            <p>{job.work_mode.replace(/_/g, " ")}</p>
          </div>
          <div>
            <strong>Industry</strong>
            <p>{job.industry || "Not specified"}</p>
          </div>
          <div>
            <strong>Education</strong>
            <p>{job.education_level || "Not specified"}</p>
          </div>
          <div>
            <strong>Experience required</strong>
            <p>{job.minimum_experience_years} years</p>
          </div>
          <div>
            <strong>Application deadline</strong>
            <p>
              {job.closing_date
                ? new Date(job.closing_date).toLocaleDateString()
                : "Not specified"}
            </p>
          </div>
        </div>
      </div>

      <div className="card">
        <h2>Job description</h2>
        <p>{job.description}</p>
      </div>

      <div className="card">
        <h2>Required skills</h2>
        {job.skill_requirements.length === 0 ? (
          <p>No specific skills have been listed.</p>
        ) : (
          <div className="skill-chips">
            {job.skill_requirements.map((skill) => (
              <span key={skill.id}>{skill.skill_name}</span>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <h2>Interested in this opportunity?</h2>

        {!user ? (
          <div className="job-login-required">
            <h3>Student account required</h3>
            <p>
              You can browse this opportunity without an account. To submit
              an application, you must create a student account or sign in.
            </p>
            <div className="job-auth-actions">
              <Link
                to="/register"
                state={{ from: { pathname: `/jobs/${job.id}` } }}
                className="primary-button"
              >
                Create student account
              </Link>
              <Link
                to="/login"
                state={{ from: { pathname: `/jobs/${job.id}` } }}
                className="text-link"
              >
                Already have an account? Log in
              </Link>
            </div>
          </div>
        ) : !isStudent ? (
          <p>
            Job applications are available to registered student accounts.
            Please sign in with a student account to apply.
          </p>
        ) : !accessToken ? (
          <p>Your session has expired. Please <Link to="/login" className="text-link">sign in again</Link>.</p>
        ) : applicationLoading ? (
          <p>Checking your application status...</p>
        ) : application ? (
          <>
            <p>You have already applied for this opportunity.</p>
            <p>
              Application status:{" "}
              <strong>{application.status.replace(/_/g, " ")}</strong>
            </p>
            <Link to="/student/jobs" className="text-link">
              View my applications ?
            </Link>
          </>
        ) : (
          <>
            <p>Submit your application directly to {job.company}.</p>

            {applicationError && (
              <p role="alert">{applicationError}</p>
            )}

            {success && (
              <p role="status">{success}</p>
            )}

            <label htmlFor="job-cover-letter">Cover letter (optional)</label>
            <textarea
              id="job-cover-letter"
              rows={5}
              placeholder="Introduce yourself and explain why you are interested in this opportunity..."
              value={coverLetter}
              onChange={(event) => setCoverLetter(event.target.value)}
              disabled={submitting}
            />

            <button
              type="button"
              onClick={handleApply}
              disabled={submitting || applicationLoading}
            >
              {submitting ? "Submitting application..." : "Apply now"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

