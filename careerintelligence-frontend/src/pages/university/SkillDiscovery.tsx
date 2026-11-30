import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import {
  getSkillDiscoveries,
  reviewSkillDiscovery,
  type SkillDiscovery as SkillDiscoveryItem,
} from "../../api";

export default function SkillDiscovery() {
  const { accessToken } = useAuth();

  const [items, setItems] = useState<SkillDiscoveryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [workingId, setWorkingId] = useState<number | null>(null);

  const loadDiscoveries = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      setError("Your session has expired. Please sign in again.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const results = await getSkillDiscoveries(accessToken, "pending");
      setItems(results);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load discovered skills.",
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadDiscoveries();
  }, [loadDiscoveries]);

  async function handleReview(
    id: number,
    action: "approve" | "reject",
  ) {
    if (!accessToken) return;

    setWorkingId(id);
    setError("");
    setMessage("");

    try {
      const result = await reviewSkillDiscovery(accessToken, id, action);
      setMessage(result.message);
      await loadDiscoveries();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "The review action could not be completed.",
      );
    } finally {
      setWorkingId(null);
    }
  }

  return (
    <div className="page university-skill-discovery">
      <div className="page-header">
        <div>
          <span className="eyebrow">UNIVERSITY / SKILLS INTELLIGENCE</span>
          <h1>Skill Discovery</h1>
          <p>
            Review skills identified in student documents before adding them
            to the shared skills catalogue.
          </p>
        </div>
        <button
          type="button"
          className="secondary-button"
          onClick={() => void loadDiscoveries()}
          disabled={loading}
        >
          Refresh
        </button>
      </div>

      <section className="card">
        <div className="page-header review-header">
          <div>
            <h2>Pending skill reviews</h2>
            <p>
              These are candidate skills discovered during document analysis.
              They are not yet approved catalogue skills.
            </p>
          </div>
          <div className="stat-card">
            <span>Awaiting review</span>
            <strong>{items.length}</strong>
          </div>
        </div>

        {message && <p role="status">{message}</p>}
        {error && <p role="alert" className="error-message">{error}</p>}

        {loading ? (
          <p>Loading discovered skills...</p>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <h3>No pending discoveries</h3>
            <p>
              Newly identified skills from uploaded documents will appear
              here when they require review.
            </p>
          </div>
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Skill</th>
                  <th>Category</th>
                  <th>Aliases detected</th>
                  <th>Occurrences</th>
                  <th>Discovered</th>
                  <th>Review</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.name}</strong></td>
                    <td>{item.category || "Uncategorised"}</td>
                    <td>{item.aliases?.join(", ") || "None"}</td>
                    <td>{item.occurrence_count}</td>
                    <td>
                      {new Date(item.created_at).toLocaleDateString()}
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button
                          type="button"
                          className="primary-button"
                          disabled={workingId !== null}
                          onClick={() => void handleReview(item.id, "approve")}
                        >
                          {workingId === item.id ? "Processing..." : "Approve"}
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          disabled={workingId !== null}
                          onClick={() => void handleReview(item.id, "reject")}
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
