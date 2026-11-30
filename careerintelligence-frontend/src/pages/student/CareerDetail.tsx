import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getPublicCareers, type Career } from "../../api";

export default function CareerDetail() {
  const { careerId } = useParams();
  const [career, setCareer] = useState<Career | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const id = Number(careerId);

    if (!Number.isInteger(id) || id <= 0) {
      setError("Career not found.");
      setLoading(false);
      return;
    }

    getPublicCareers()
      .then((careers) => {
        if (!active) return;
        const found = careers.find((item) => item.id === id);
        if (found) setCareer(found);
        else setError("This career could not be found.");
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load career details.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [careerId]);

  return (
    <main className="page">
      <Link to="/careers" className="back-link">? Back to careers</Link>

      {loading && <p>Loading career details...</p>}
      {error && <div className="error-message">{error}</div>}

      {!loading && career && (
        <>
          <header className="page-header">
            <div>
              <span className="eyebrow">{career.industry || "CAREER PATH"}</span>
              <h1>{career.title}</h1>
              <p>{career.description || "No career description available."}</p>
            </div>
          </header>

          <section className="card">
            <h2>Education requirements</h2>
            <p>{career.education_level || "Not specified"}</p>
          </section>

          <section className="card">
            <h2>Required skills</h2>
            {career.skill_requirements.length === 0 ? (
              <p>No skill requirements have been added yet.</p>
            ) : (
              <div className="skills-grid">
                {career.skill_requirements.map((skill) => (
                  <article className="skill-card" key={skill.id}>
                    <h3>{skill.skill_name}</h3>
                    <p>Target proficiency: {skill.target_level}%</p>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{ width: `${Math.min(100, Math.max(0, skill.target_level))}%` }}
                      />
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <h2>Ready to assess your skills?</h2>
            <p>Sign in as a student to compare your assessed skills with this career's requirements.</p>
            <Link to="/login" state={{ from: { pathname: "/student/skill-gap" } }} className="primary-button">
              Analyze my gaps
            </Link>
          </section>
        </>
      )}
    </main>
  );
}

