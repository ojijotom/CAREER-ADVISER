import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "../../auth/AuthContext";
import {
  getEmployerProfile,
  updateEmployerProfile,
  type UpdateEmployerProfileData,
} from "../../api";

const emptyProfile: UpdateEmployerProfileData = {
  company_name: "",
  industry: "",
  location: "",
  website: "",
  description: "",
};

export default function CompanyProfile() {
  const { accessToken } = useAuth();

  const [profile, setProfile] =
    useState<UpdateEmployerProfileData>(emptyProfile);
  const [isVerified, setIsVerified] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      if (!accessToken) {
        setError("You must be signed in to view your company profile.");
        setLoading(false);
        return;
      }

      try {
        const data = await getEmployerProfile(accessToken);

        if (!cancelled) {
          setProfile({
            company_name: data.company_name,
            industry: data.industry,
            location: data.location,
            website: data.website,
            description: data.description,
          });
          setIsVerified(data.is_verified);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load your company profile.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  function updateField(
    field: keyof UpdateEmployerProfileData,
    value: string,
  ) {
    setProfile((current) => ({
      ...current,
      [field]: value,
    }));
    setSuccess("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!accessToken) {
      setError("You must be signed in to save your company profile.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const updated = await updateEmployerProfile(accessToken, profile);

      setProfile({
        company_name: updated.company_name,
        industry: updated.industry,
        location: updated.location,
        website: updated.website,
        description: updated.description,
      });

      setIsVerified(updated.is_verified);
      setSuccess("Company profile updated successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save your company profile.",
      );
    } finally {
      setSaving(false);
    }
  }

  const initials =
    profile.company_name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word.charAt(0))
      .join("")
      .toUpperCase() || "CO";

  if (loading) {
    return (
      <div className="page narrow-page">
        <p>Loading company profile...</p>
      </div>
    );
  }

  return (
    <div className="page narrow-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">COMPANY PROFILE</span>
          <h1>Tell candidates about your company.</h1>
          <p>
            Keep your company information accurate so candidates understand
            who is hiring.
          </p>
        </div>
      </div>

      <section className="panel form-panel">
        <div className="company-profile-header">
          <div className="large-company-avatar">{initials}</div>
          <div>
            <h2>{profile.company_name || "Your company"}</h2>
            <p>
              {[profile.industry, profile.location]
                .filter(Boolean)
                .join(" · ") || "Add your industry and location"}
            </p>
            <p>
              Verification: {isVerified ? "Verified" : "Not verified"}
            </p>
          </div>
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        {success && (
          <p className="form-success" role="status">
            {success}
          </p>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <label>
              Company name
              <input
                type="text"
                value={profile.company_name}
                onChange={(event) =>
                  updateField("company_name", event.target.value)
                }
                maxLength={200}
                required
              />
            </label>

            <label>
              Industry
              <input
                type="text"
                value={profile.industry}
                onChange={(event) =>
                  updateField("industry", event.target.value)
                }
                maxLength={150}
              />
            </label>

            <label>
              Location
              <input
                type="text"
                value={profile.location}
                onChange={(event) =>
                  updateField("location", event.target.value)
                }
                maxLength={200}
              />
            </label>

            <label>
              Website
              <input
                type="url"
                value={profile.website}
                onChange={(event) =>
                  updateField("website", event.target.value)
                }
                placeholder="https://example.com"
              />
            </label>
          </div>

          <label>
            Company description
            <textarea
              value={profile.description}
              onChange={(event) =>
                updateField("description", event.target.value)
              }
              rows={6}
            />
          </label>

          <div className="form-actions">
            <button
              className="primary-button"
              type="submit"
              disabled={saving}
            >
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
