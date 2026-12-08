import { useState, type FormEvent } from "react";
import { Link,useLocation, useNavigate } from "react-router-dom";
import { useAuth, roleHome, type UserRole } from "../../auth/AuthContext";
import { getCurrentUser, loginAccount } from "../../api";

const roleLabels: Record<UserRole, string> = {
  student: "Student",
  employer: "Employer",
  university: "University / Career Adviser",
};

export default function Login() {
 const navigate = useNavigate();
  const location = useLocation();
  const registrationSuccess = location.state?.registrationSuccess;
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<UserRole>("student");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const tokens = await loginAccount(email.trim(), password);
      const profile = await getCurrentUser(tokens.access);

      if (profile.role !== role) {
        setError(
          `This account is registered as ${roleLabels[profile.role]}. Select the correct account type.`,
        );
        return;
      }

      const fullName =
        `${profile.first_name} ${profile.last_name}`.trim() ||
        profile.username;

      const user = {
        id: profile.id,
        username: profile.username,
        name: fullName,
        email: profile.email,
        role: profile.role,
        phone_number: profile.phone_number,
      };

           signIn(user, tokens);

      const redirectTo = location.state?.from?.pathname;

      if (redirectTo && redirectTo.startsWith("/")) {
        navigate(redirectTo, { replace: true });
      } else {
        navigate(roleHome(profile.role), { replace: true });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Login failed. Please check your details and try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="auth-card">
      <div className="auth-heading">
        <span className="eyebrow">WELCOME BACK</span>
        <h1>Sign in</h1>
        <p>Continue your Career Intelligence journey.</p>
      </div>

      {registrationSuccess && (
        <p className="auth-success" role="status">
          {registrationSuccess}
        </p>
      )}

      <form onSubmit={handleSubmit} className="form">
        <label>
          Account type
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
          >
            <option value="student">Student</option>
            <option value="employer">Employer</option>
            <option value="university">University / Career Adviser</option>
          </select>
        </label>

        <label>
          Email address or username
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="text"
            placeholder="Email or username"
            autoComplete="username"
            required
          />
        </label>

        <label>
          Password
          <div className="password-input-wrapper">
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
            >
              {showPassword ? (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.2A11 11 0 0121 12a11.8 11.8 0 01-3.2 4.2M6.2 6.2A11.8 11.8 0 003 12a11 11 0 005.5 5.8 10.8 10.8 0 005.5.9" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              )}
            </button>
          </div>
        </label>

        <div className="auth-forgot-password">
          <Link to="/forgot-password">Forgot password?</Link>
        </div>
        {error && <div className="auth-error">{error}</div>}

        <button
          className="primary-button full"
          type="submit"
          disabled={loading}
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>

      <p className="auth-switch">
        Don't have an account? <Link to="/register">Create one</Link>
      </p>
    </section>
  );
}


