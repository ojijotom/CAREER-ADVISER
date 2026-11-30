import { useEffect, useMemo, useState } from "react";
import { getPublicSkillCatalogue, type CatalogueSkill } from "../../api";

export default function PublicSkills() {
  const [skills, setSkills] = useState<CatalogueSkill[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getPublicSkillCatalogue()
      .then(setSkills)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(
    () => Array.from(new Set(skills.map((skill) => skill.category).filter(Boolean))),
    [skills],
  );

  const filteredSkills = useMemo(() => {
    const query = search.toLowerCase().trim();

    return skills.filter((skill) => {
      const matchesSearch =
        !query ||
        skill.name.toLowerCase().includes(query) ||
        skill.category.toLowerCase().includes(query) ||
        skill.description.toLowerCase().includes(query);

      const matchesCategory =
        category === "all" || skill.category === category;

      return matchesSearch && matchesCategory;
    });
  }, [skills, search, category]);

  return (
    <div className="page skills-catalogue-page">
      <div className="page-header skills-catalogue-header">
        <div>
          <span className="eyebrow">SKILLS LIBRARY</span>
          <h1>Explore skills</h1>
          <p>Discover skills used across careers and the job market.</p>
        </div>
      </div>

      <div className="filter-bar skills-catalogue-filters">
        <input
          type="search"
          placeholder="Search skills..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <select
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          <option value="all">All categories</option>
          {categories.map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>
      </div>

      {loading && <p>Loading skills catalogue...</p>}

      {error && (
        <div className="card">
          <p>{error}</p>
          <button onClick={() => window.location.reload()}>Retry</button>
        </div>
      )}

      {!loading && !error && (
        <>
          <p>{filteredSkills.length} skills found</p>

          {filteredSkills.length === 0 ? (
            <div className="card">
              <h3>No skills found</h3>
              <p>Try a different search term or category.</p>
            </div>
          ) : (
            <div className="skill-catalogue-grid">
              {filteredSkills.map((skill) => (
                <article className="card skill-catalogue-card" key={skill.id}>
                  <span className="eyebrow">{skill.category}</span>
                  <h3>{skill.name}</h3>
                  <p>{skill.description || "Explore this skill and its relevance to professional careers."}</p>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
