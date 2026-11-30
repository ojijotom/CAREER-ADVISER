import { useEffect, useState } from "react";
import CareerCard from "../../components/CareerCard";
import { getPublicCareers, type Career } from "../../api";

export default function Careers() {
  const [careers, setCareers] = useState<Career[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getPublicCareers()
      .then((data) => {
        setCareers(data);
        setError("");
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load careers.",
        );
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredCareers = careers.filter((career) => {
    const query = search.trim().toLowerCase();

    if (!query) return true;

    return (
      career.title.toLowerCase().includes(query) ||
      career.industry.toLowerCase().includes(query) ||
      career.description.toLowerCase().includes(query) ||
      career.education_level.toLowerCase().includes(query) ||
      career.skill_requirements.some((skill) =>
        skill.skill_name.toLowerCase().includes(query),
      )
    );
  });

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">CAREER INTELLIGENCE</span>
          <h1>Career paths</h1>
          <p>Explore career paths, industries, education requirements, and essential skills.</p>
        </div>
      </div>

      <div className="filter-bar">
        <input
          type="search"
          placeholder="Search careers, industries, or skills..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      {loading && <p>Loading careers...</p>}

      {error && (
        <div className="error-message">
          <p>{error}</p>
          <button onClick={() => window.location.reload()}>Retry</button>
        </div>
      )}

      {!loading && !error && filteredCareers.length === 0 && (
        <p>
          {careers.length === 0
            ? "No careers are currently available."
            : "No careers match your search."}
        </p>
      )}

      {!loading && !error && filteredCareers.length > 0 && (
        <div className="cards-grid three">
          {filteredCareers.map((career) => (
            <CareerCard key={career.id} career={career} />
          ))}
        </div>
      )}
    </div>
  );
}
