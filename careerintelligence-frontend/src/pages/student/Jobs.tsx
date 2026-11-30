import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getPublicVacancies, type PublicVacancy } from "../../api";

export default function Jobs() {
  const [jobs, setJobs] = useState<PublicVacancy[]>([]);
  const [search, setSearch] = useState("");
  const [location, setLocation] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getPublicVacancies()
      .then(setJobs)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const locations = useMemo(
    () => Array.from(new Set(jobs.map((job) => job.location).filter(Boolean))),
    [jobs],
  );

  const filteredJobs = useMemo(() => {
    const query = search.toLowerCase().trim();

    return jobs.filter((job) => {
      const matchesSearch =
        !query ||
        job.title.toLowerCase().includes(query) ||
        job.company.toLowerCase().includes(query) ||
        job.industry.toLowerCase().includes(query) ||
        job.description.toLowerCase().includes(query) ||
        job.skill_requirements.some((skill =>
          skill.skill_name.toLowerCase().includes(query)
        ));

      const matchesLocation =
        location === "all" || job.location === location;

      return matchesSearch && matchesLocation;
    });
  }, [jobs, search, location]);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">CAREER OPPORTUNITIES</span>
          <h1>Job opportunities</h1>
          <p>Explore real opportunities published by registered employers.</p>
        </div>
      </div>

      <div className="filter-bar">
        <input
          type="search"
          placeholder="Search jobs, companies or skills..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <select
          value={location}
          onChange={(event) => setLocation(event.target.value)}
        >
          <option value="all">All locations</option>
          {locations.map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>
      </div>

      {loading && <p>Loading opportunities...</p>}

      {error && (
        <div className="card">
          <p>{error}</p>
          <button onClick={() => window.location.reload()}>Retry</button>
        </div>
      )}

      {!loading && !error && (
        <>
          <p className="text-muted">
            {filteredJobs.length} opportunit{filteredJobs.length === 1 ? "y" : "ies"} found
          </p>

          {filteredJobs.length === 0 ? (
            <div className="card">
              <h3>No vacancies found</h3>
              <p>
                There are currently no matching vacancies. Try another search
                or check again later.
              </p>
            </div>
          ) : (
            <div className="job-list">
              {filteredJobs.map((job) => (
                <article className="card job-card" key={job.id}>
                  <div className="job-company-logo">
                    {job.company?.charAt(0)?.toUpperCase() || "C"}
                  </div>

                  <div className="job-main">
                    <div className="job-header">
                      <div>
                        <h3>{job.title}</h3>
                        <p>{job.company} · {job.location}</p>
                      </div>
                    </div>

                    <div className="skill-chips">
                      {job.skill_requirements.slice(0, 5).map((skill) => (
                        <span key={skill.id}>{skill.skill_name}</span>
                      ))}
                    </div>

                    <p>
                      {job.employment_type.replace(/_/g, " ")} · {job.work_mode.replace(/_/g, " ")}
                    </p>

                    <Link
                      to={`/jobs/${job.id}`}
                      className="text-link"
                    >
                      View opportunity →
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

