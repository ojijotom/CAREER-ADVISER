import { useEffect, useState } from "react";
import {
  getStudentSkills,
  updateStudentSkill,
  type StudentSkill,
} from "../../api";
import { useAuth } from "../../auth/AuthContext";
import { useToast } from "../../components/ToastProvider";

export default function Skills() {
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const [skills, setSkills] = useState<StudentSkill[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [level, setLevel] = useState("");
  const [evidence, setEvidence] = useState("");

  async function loadSkills() {
    if (!accessToken) {
      setLoading(false);
      return;
    }

    try {
      const data = await getStudentSkills(accessToken);
      setSkills(data);
      setError("");
    } catch {
      setError("Failed to load your skills. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadSkills();
  }, [accessToken]);

  function startEditing(skill: StudentSkill) {
    setEditingId(skill.id);
    setLevel(skill.level === null ? "" : String(skill.level));
    setEvidence(skill.evidence_description || "");
    setError("");
  }

  async function saveSkill(skillId: number) {
    if (!accessToken) return;

    const numericLevel = level.trim() === "" ? null : Number(level);

    if (
      numericLevel !== null &&
      (!Number.isInteger(numericLevel) ||
        numericLevel < 0 ||
        numericLevel > 100)
    ) {
      setError("Enter a whole-number proficiency from 0 to 100.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const result = await updateStudentSkill(accessToken, skillId, {
        level: numericLevel,
        evidence_description: evidence,
      });

      setSkills((current) =>
        current.map((skill) =>
          skill.id === skillId ? result.skill : skill,
        ),
      );

      setEditingId(null);
      showToast("Skill updated successfully.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Unable to update this skill.", "error");
    } finally {
      setSaving(false);
    }
  }

  const assessedSkills = skills.filter((skill) => skill.level !== null);
  const average =
    assessedSkills.length > 0
      ? Math.round(
          assessedSkills.reduce(
            (sum, skill) => sum + (skill.level ?? 0),
            0,
          ) / assessedSkills.length,
        )
      : null;

  const verifiedCount = skills.filter((skill) => skill.verified).length;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">SKILL PASSPORT</span>
          <h1>Your skills</h1>
          <p>Track your proficiency and the evidence supporting each skill.</p>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="stat-card highlight">
          <span>Average skill level</span>
          <strong>{average !== null ? `${average}%` : "N/A"}</strong>
          <small>Based on assessed skills</small>
        </div>
        <div className="stat-card">
          <span>Verified skills</span>
          <strong>{verifiedCount}</strong>
          <small>Verified by an authorised reviewer</small>
        </div>
        <div className="stat-card">
          <span>Skills tracked</span>
          <strong>{skills.length}</strong>
          <small>Your current skill profile</small>
        </div>
      </div>

      {loading && <div className="stat-card">Loading your skills...</div>}

      {error && <div className="stat-card" role="alert">{error}</div>}

      {!loading && !error && skills.length === 0 && (
        <div className="stat-card">
          <h3>No skills found yet</h3>
          <p>Upload your CV or transcript to start building your skill profile.</p>
        </div>
      )}

      {!loading && skills.length > 0 && (
        <div className="cards-grid two skills-grid">
          {skills.map((skill) => (
            <div className="stat-card skill-detail-card" key={skill.id}>
              <h3>{skill.skill_name}</h3>
              <small>{skill.skill_category}</small>

              <p>
                <strong>Proficiency:</strong>{" "}
                {skill.level !== null ? `${skill.level}%` : "Not assessed"}
              </p>
              <p>
                <strong>Source:</strong> {skill.source.replace(/_/g, " ")}
              </p>
              <p>
                <strong>Verification:</strong>{" "}
                {skill.verified ? "Verified" : "Not verified"}
              </p>
              <p>
                <strong>Evidence:</strong>{" "}
                {skill.evidence_description || "No evidence description"}
              </p>

              {editingId === skill.id ? (
                <div className="skill-editor">
                  <label>
                    Your proficiency (0–100%)
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      value={level}
                      onChange={(event) => setLevel(event.target.value)}
                      placeholder="Leave empty if not assessed"
                    />
                  </label>

                  <label>
                    Evidence or explanation
                    <textarea
                      value={evidence}
                      onChange={(event) => setEvidence(event.target.value)}
                      rows={3}
                    />
                  </label>

                  <div className="skill-editor-actions">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void saveSkill(skill.id)}
                    >
                      {saving ? "Saving..." : "Save changes"}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setEditingId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => startEditing(skill)}>
                  Update proficiency
                </button>
              )}

              {!skill.verified && (
                <small>
                  Your proficiency entry is self-reported and does not count as
                  verified evidence.
                </small>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}







