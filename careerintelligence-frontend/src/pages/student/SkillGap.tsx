import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import {
  getStudentCareerGuidance,
  type CareerGuidanceResponse,
  type CareerGuidanceResult,
  type SkillGapItem,
} from "../../api";
import ProgressBar from "../../components/ProgressBar";
import "./SkillGap.css";

function formatLevel(value: number | null): string {
  return value === null ? "Not assessed" : `${value}%`;
}

function SkillGapCard({ item }: { item: SkillGapItem }) {
  const isUnassessed = item.status === "not_assessed";
  const reached = item.status === "target_reached";

  const statusLabel = isUnassessed
    ? "Assessment required"
    : reached
      ? "Target reached"
      : "Improvement needed";

  const statusClass = isUnassessed
    ? "unassessed"
    : reached
      ? "reached"
      : "improvement";

  return (
    <article className={`card skill-gap-card ${statusClass}`}>
      <div className="skill-gap-card-header">
        <div className="skill-gap-name">
          <div className="skill-gap-icon" aria-hidden="true">
            {item.skill.substring(0, 1).toUpperCase()}
          </div>

          <div>
            <h3>{item.skill}</h3>
            <span className={`skill-gap-status ${statusClass}`}>
              {statusLabel}
            </span>
          </div>
        </div>

        <div className={`skill-gap-result ${statusClass}`}>
          {isUnassessed
            ? "Not assessed"
            : reached
              ? "Target reached"
              : `${item.gap}% gap`}
        </div>
      </div>

      <div className="skill-gap-levels">
        <div>
          <span className="muted">Current level</span>
          <strong>{formatLevel(item.current_level)}</strong>
        </div>

        <div>
          <span className="muted">Career target</span>
          <strong>{item.target_level}%</strong>
        </div>
      </div>

      {item.current_level !== null ? (
        <div className="skill-gap-progress">
          <div className="skill-gap-progress-label">
            <span>Assessed skill level</span>
            <strong>{item.current_level}%</strong>
          </div>

          <ProgressBar
            value={item.current_level}
            label={`Current ${item.current_level}% · Target ${item.target_level}%`}
          />
        </div>
      ) : (
        <div className="skill-gap-unassessed-info">
          <div className="skill-gap-info-heading">
            <span aria-hidden="true">ⓘ</span>
            Assessment needed
          </div>

          <p>
            Your current ability has not been assessed. Complete an
            assessment before a measured skill gap can be calculated.
          </p>

          <div className="skill-gap-target">
            <span>Required career target</span>
            <strong>{item.target_level}%</strong>
          </div>
        </div>
      )}

      {!isUnassessed && !reached && (
        <p className="skill-gap-description">
          Improve this skill through practical learning and
          evidence-backed activities.
        </p>
      )}

      {reached && (
        <p className="skill-gap-description success">
          Your assessed level meets or exceeds this career's target.
        </p>
      )}

      <div className="skill-gap-card-footer">
        <span>
          {item.verified
            ? "✓ Verified evidence"
            : isUnassessed
              ? "Awaiting assessment"
              : "Unverified evidence"}
        </span>
      </div>
    </article>
  );
}
function CareerDetails({ career }: { career: CareerGuidanceResult }) {
  const analysis = career.skill_gaps;

  return (
    <>
      <div className="grid grid-3">
        <div className="card">
          <span className="muted">Skills to improve</span>
          <h2>{analysis.skills_requiring_improvement}</h2>
        </div>
        <div className="card">
          <span className="muted">Targets reached</span>
          <h2>{analysis.skills_at_target}</h2>
        </div>
        <div className="card">
          <span className="muted">Not assessed</span>
          <h2>{analysis.skills_not_assessed}</h2>
        </div>
      </div>

      <section className="card">
        <h3>Career overview</h3>
        <p>{career.description || "No career description available."}</p>
        <p className="muted">
          Industry: {career.industry || "Not specified"}
        </p>
        <p className="muted">
          Profile data completeness: {career.data_completeness}%
        </p>
      </section>

      <section>
        <div className="page-header">
          <div>
            <h2>Required skill analysis</h2>
            <p className="muted">
              Skills are ranked by measured gap and estimated assessment priority.
            </p>
          </div>
        </div>

        {analysis.gaps.length === 0 ? (
          <div className="card">
            No skill requirements have been configured for this career yet.
          </div>
        ) : (
          <div className="gap-skills-grid">
            {analysis.gaps.map((item) => (
              <SkillGapCard key={item.skill} item={item} />
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="page-header">
          <div>
            <h2>Recommended next steps</h2>
            <p className="muted">
              Practical learning actions and assessments based on your results.
            </p>
          </div>
        </div>

        {career.learning_recommendations.length === 0 ? (
          <div className="card">
            No additional learning actions are currently required for this career.
          </div>
        ) : (
          <div className="gap-list">
            {career.learning_recommendations.map((recommendation, index) => (
              <article
                className="card"
                key={`${recommendation.skill}-${index}`}
              >
                <h3>{recommendation.skill}</h3>
                <span className="muted">
                  {recommendation.recommendation_type === "assessment"
                    ? "Assessment recommended"
                    : "Learning recommended"}
                </span>
                <p>{recommendation.explanation}</p>
                <strong>Actions</strong>
                <ul>
                  {recommendation.actions.map((action) => (
                    <li key={action}>{action}</li>
                  ))}
                </ul>
                <strong>Suggested practical project</strong>
                <p>{recommendation.suggested_project}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export default function SkillGap() {
  const { accessToken } = useAuth();
  const [data, setData] = useState<CareerGuidanceResponse | null>(null);
  const [selectedCareerId, setSelectedCareerId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadGuidance = useCallback(async () => {
    if (!accessToken) {
      setError("Please sign in to view your personalised skill-gap analysis.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const result = await getStudentCareerGuidance(accessToken);
      setData(result);

      setSelectedCareerId((previous) => {
        if (
          previous !== null &&
          result.career_results.some((career) => career.career_id === previous)
        ) {
          return previous;
        }

        return result.career_results[0]?.career_id ?? null;
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load career guidance. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadGuidance();
  }, [loadGuidance]);

  const selectedCareer =
    data?.career_results.find(
      (career) => career.career_id === selectedCareerId,
    ) ?? null;

  if (loading) {
    return (
      <div className="page">
        <h1>Analysing your skill gaps</h1>
        <p className="muted">
          Comparing your recorded skills with active career requirements...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page">
        <div className="page-header">
          <div>
            <span className="eyebrow">GAP ANALYSIS</span>
            <h1>Your skill gaps</h1>
          </div>
        </div>
        <div className="card">
          <h3>Career analysis unavailable</h3>
          <p>{error}</p>
          <button type="button" onClick={() => void loadGuidance()}>
            Try again
          </button>
          <p>
            You can also update your skills in{" "}
            <Link to="/student/skills">My Skills</Link>.
          </p>
        </div>
      </div>
    );
  }

  if (!data || data.career_results.length === 0) {
    return (
      <div className="page">
        <h1>Your skill gaps</h1>
        <div className="card">
          No career results are available yet. Add your skills and ensure the
          career catalogue contains active careers with skill requirements.
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">PERSONALISED GAP ANALYSIS</span>
          <h1>Your skill gaps</h1>
          <p>
            Analysis based on your recorded skills and active career requirements.
          </p>
        </div>
        <button type="button" onClick={() => void loadGuidance()}>
          Refresh analysis
        </button>
      </div>

      <div className="card explanation">
        <div>
          <h3>How your analysis works</h3>
          <p>
            Skill levels are compared with career targets. Missing assessments
            are shown separately and are not treated as zero. Compatibility
            scores are calculated by the career matching engine.
          </p>
        </div>
      </div>

      <section>
        <h2>Career matches</h2>
        <div className="gap-list">
          {data.career_results.map((career, index) => (
            <button
              type="button"
              key={career.career_id}
              className="card"
              onClick={() => setSelectedCareerId(career.career_id)}
              aria-pressed={selectedCareerId === career.career_id}
              style={{
                width: "100%",
                textAlign: "left",
                cursor: "pointer",
                border:
                  selectedCareerId === career.career_id
                    ? "2px solid var(--primary, #2563eb)"
                    : undefined,
              }}
            >
              <div className="skill-title">
                <div>
                  <span className="muted">Career match #{index + 1}</span>
                  <h3>{career.career_title}</h3>
                </div>
                <strong>
                  {career.compatibility_score === null
                    ? "Not enough data"
                    : `${career.compatibility_score}%`}
                </strong>
              </div>
              <span className="muted">
                Data completeness: {career.data_completeness}%
              </span>
            </button>
          ))}
        </div>
      </section>

      {selectedCareer && (
        <CareerDetails career={selectedCareer} />
      )}

      {data.guidance && (
        <section className="card">
          <h2>AI career guidance</h2>
          <p>{data.guidance}</p>
        </section>
      )}
    </div>
  );
}

