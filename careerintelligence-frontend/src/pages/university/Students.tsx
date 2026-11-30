import { useEffect, useMemo, useState } from "react";
import {
  getUniversityStudents,
  type UniversityStudent,
} from "../../api";
import { useAuth } from "../../auth/AuthContext";

export default function UniversityStudents() {
  const { accessToken } = useAuth();

  const [students, setStudents] = useState<UniversityStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [programmeFilter, setProgrammeFilter] = useState("");
  const [graduationFilter, setGraduationFilter] = useState("");

  useEffect(() => {
    let active = true;

    async function loadStudents() {
      if (!accessToken) {
        setError("You must be logged in to view students.");
        setLoading(false);
        return;
      }

      try {
        const data = await getUniversityStudents(accessToken);
        if (active) {
          setStudents(data);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load students. Please try again.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadStudents();

    return () => {
      active = false;
    };
  }, [accessToken]);

  const programmes = useMemo(
    () =>
      [...new Set(students.map((s) => s.programme).filter(Boolean))].sort(),
    [students],
  );

  const graduationYears = useMemo(
    () =>
      [...new Set(
        students
          .map((s) => s.graduation_year)
          .filter((year): year is number => year !== null),
      )].sort((a, b) => a - b),
    [students],
  );

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();

    return students.filter((student) => {
      const matchesSearch =
        !query ||
        [
          student.first_name,
          student.last_name,
          student.email,
          student.programme,
          student.education_level,
          student.location,
        ].some((value) => (value || "").toLowerCase().includes(query));

      const matchesProgramme =
        !programmeFilter || student.programme === programmeFilter;

      const matchesGraduation =
        !graduationFilter ||
        String(student.graduation_year) === graduationFilter;

      return matchesSearch && matchesProgramme && matchesGraduation;
    });
  }, [students, search, programmeFilter, graduationFilter]);

  const resetFilters = () => {
    setSearch("");
    setProgrammeFilter("");
    setGraduationFilter("");
  };

  return (
    <div className="page university-students">
      <div className="page-header">
        <div>
          <span className="eyebrow">INSTITUTIONAL RECORDS</span>
          <h1>Students</h1>
          <p>View and search students associated with your institution.</p>
        </div>
      </div>

      <div className="cards-grid two" style={{ marginBottom: 20 }}>
        <section className="card">
          <span className="eyebrow">REGISTERED STUDENTS</span>
          <h2>{loading ? "..." : students.length}</h2>
          <p>Total students associated with your institution.</p>
        </section>

        <section className="card">
          <span className="eyebrow">SEARCH RESULTS</span>
          <h2>{loading ? "..." : filteredStudents.length}</h2>
          <p>Students matching your current filters.</p>
        </section>
      </div>

      <div className="card">
        <div className="section-header">
          <h2>Registered Students</h2>
          <span>{filteredStudents.length} results</span>
        </div>

        {!loading && !error && students.length > 0 && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 12,
              marginBottom: 20,
            }}
          >
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, programme or location..."
              aria-label="Search students"
              style={{ flex: "1 1 250px" }}
            />

            <select
              value={programmeFilter}
              onChange={(e) => setProgrammeFilter(e.target.value)}
              aria-label="Filter by programme"
              style={{ flex: "1 1 180px" }}
            >
              <option value="">All programmes</option>
              {programmes.map((programme) => (
                <option key={programme} value={programme}>
                  {programme}
                </option>
              ))}
            </select>

            <select
              value={graduationFilter}
              onChange={(e) => setGraduationFilter(e.target.value)}
              aria-label="Filter by graduation year"
              style={{ flex: "1 1 150px" }}
            >
              <option value="">All graduation years</option>
              {graduationYears.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="secondary-button"
              onClick={resetFilters}
            >
              Reset filters
            </button>
          </div>
        )}

        {loading ? (
          <p>Loading students...</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : students.length === 0 ? (
          <p>No students are currently associated with your institution.</p>
        ) : filteredStudents.length === 0 ? (
          <p>No students match your search or selected filters.</p>
        ) : (
          <div className="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Email</th>
                  <th>Programme</th>
                  <th>Education Level</th>
                  <th>Graduation Year</th>
                  <th>Location</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((student) => (
                  <tr key={student.id}>
                    <td>
                      {student.first_name} {student.last_name}
                    </td>
                    <td>{student.email}</td>
                    <td>{student.programme || "Not provided"}</td>
                    <td>{student.education_level || "Not provided"}</td>
                    <td>{student.graduation_year ?? "Not provided"}</td>
                    <td>{student.location || "Not provided"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
