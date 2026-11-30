import { useEffect, useMemo, useState } from "react";
import { getPublicSkillCatalogue, type CatalogueSkill } from "../api";
import Navbar from "../components/Navbar";

export default function PublicSkills() {
  const [skills, setSkills] = useState<CatalogueSkill[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getPublicSkillCatalogue()
      .then(setSkills)
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load skills.");
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredSkills = useMemo(() => {
    const term = search.toLowerCase().trim();

    if (!term) return skills;

    return skills.filter((skill) =>
      `${skill.name} ${skill.category} ${skill.description}`
        .toLowerCase()
        .includes(term)
    );
  }, [skills, search]);

  return (
    <div className="landing-page">
      <Navbar />

      <main className="page-container public-skills-page">
        <section className="page-header public-skills-header">
          <h1>Skills Catalogue</h1>
          <p>
            Explore skills relevant to careers, discover areas for development,
            and understand the skills employers need.
          </p>
        </section>

        <div className="search-container public-skills-search">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search skills or categories..."
          />
        </div>

        {loading && <p>Loading skills catalogue...</p>}

        {error && <p className="error-message">{error}</p>}

        {!loading && !error && (
          <>
            <p>{filteredSkills.length} skills found</p>

            {filteredSkills.length === 0 ? (
              <p>No skills match your search.</p>
            ) : (
              <div className="skills-grid public-skills-grid">
                {filteredSkills.map((skill) => (
                  <article className="skill-card public-skill-card" key={skill.id}>
                    <h3>{skill.name}</h3>
                    <span className="skill-category">{skill.category}</span>
                    <p>{skill.description || "No description available."}</p>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
