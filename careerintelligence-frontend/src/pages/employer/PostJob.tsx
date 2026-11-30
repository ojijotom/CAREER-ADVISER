import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { createEmployerVacancy } from "../../api";

export default function PostJob() {
  const { accessToken } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess(false);

    if (!accessToken) {
      setError("Your session has expired. Please sign in again.");
      return;
    }

    const form = event.currentTarget;
    const values = new FormData(form);

    const vacancy = {
      title: String(values.get("title") || "").trim(),
      description: String(values.get("description") || "").trim(),
      industry: String(values.get("industry") || "").trim(),
      location: String(values.get("location") || "").trim(),
      employment_type: String(values.get("employment_type") || "full_time"),
      work_mode: String(values.get("work_mode") || "onsite"),
      status: "active" as const,
      education_level: String(values.get("education_level") || "").trim(),
      minimum_experience_years: Number(
        values.get("minimum_experience_years") || 0,
      ),
      closing_date: String(values.get("closing_date") || "") || null,
    };

    try {
      setSubmitting(true);
      await createEmployerVacancy(accessToken, vacancy);
      setSuccess(true);
      form.reset();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "The job could not be saved. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page narrow-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">NEW OPPORTUNITY</span>
          <h1>Post a job.</h1>
          <p>
            Provide accurate vacancy details so suitable candidates can
            discover and apply for the opportunity.
          </p>
        </div>
      </div>

      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="success-message" role="status">
          <strong>Job published successfully.</strong>
          <span>Your vacancy has been saved by the backend.</span>
          <Link to="/employer/jobs">View your jobs</Link>
        </div>
      )}

      <form className="panel form-panel" onSubmit={handleSubmit}>
        <div className="form-grid">
          <label>
            Job title
            <input
              name="title"
              required
              maxLength={200}
              placeholder="e.g. Data Analyst"
            />
          </label>

          <label>
            Industry
            <input
              name="industry"
              required
              placeholder="e.g. Finance, Healthcare, Technology"
            />
          </label>

          <label>
            Employment type
            <select name="employment_type" defaultValue="full_time">
              <option value="full_time">Full-time</option>
              <option value="part_time">Part-time</option>
              <option value="contract">Contract</option>
              <option value="internship">Internship</option>
              <option value="temporary">Temporary</option>
            </select>
          </label>

          <label>
            Work arrangement
            <select name="work_mode" defaultValue="onsite">
              <option value="onsite">On-site</option>
              <option value="hybrid">Hybrid</option>
              <option value="remote">Remote</option>
            </select>
          </label>

          <label>
            Location
            <input
              name="location"
              required
              placeholder="e.g. Kisumu, Kenya"
            />
          </label>

          <label>
            Minimum experience (years)
            <input
              name="minimum_experience_years"
              type="number"
              min="0"
              max="50"
              defaultValue="0"
              required
            />
          </label>
        </div>

        <label>
          Job description
          <textarea
            name="description"
            required
            rows={6}
            placeholder="Describe the role, responsibilities and expectations."
          />
        </label>

        <label>
          Education / qualifications
          <input
            name="education_level"
            placeholder="e.g. Diploma, Bachelor's degree or equivalent"
          />
        </label>

        <label>
          Application closing date
          <input name="closing_date" type="date" min={new Date().toISOString().slice(0, 10)} />
        </label>

        <div className="ai-info">
          <strong>Skills intelligence</strong>
          <p>
            Vacancy skill requirements are not yet part of this submission.
            They will need a separate backend feature before they can be
            saved and used for candidate matching.
          </p>
        </div>

        <div className="form-actions">
          <Link className="secondary-button" to="/employer/jobs">
            Cancel
          </Link>
          <button
            className="primary-button"
            type="submit"
            disabled={submitting}
          >
            {submitting ? "Publishing..." : "Publish Job"}
          </button>
        </div>
      </form>
    </div>
  );
}
