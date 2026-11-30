import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { confirmPasswordReset } from "../../api";

export default function ResetPassword() {
  const { uid, token } = useParams<{ uid: string; token: string }>();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");
    setError("");

    if (!uid || !token) {
      setError("This password-reset link is invalid.");
      return;
    }

    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const response = await confirmPasswordReset({
        uid,
        token,
        new_password: password,
        confirm_password: confirmPassword,
      });

      setMessage(response.message);
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reset your password. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="auth-card">
      <div className="auth-heading">
        <span className="eyebrow">ACCOUNT RECOVERY</span>
        <h1>Reset your password</h1>
        <p>Choose a new password for your Career Intelligence account.</p>
      </div>

      <form onSubmit={handleSubmit} className="form">
        <label>
          New password
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter your new password"
            autoComplete="new-password"
            required
          />
        </label>

        <label>
          Confirm new password
          <input
            type="password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder="Confirm your new password"
            autoComplete="new-password"
            required
          />
        </label>

        {message && (
          <div className="auth-success" role="status">
            {message} <Link to="/login">Sign in</Link>
          </div>
        )}

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        <button
          className="primary-button full"
          type="submit"
          disabled={loading || Boolean(message)}
        >
          {loading ? "Resetting password..." : "Reset password"}
        </button>
      </form>

      <p className="auth-switch">
        <Link to="/login">Back to sign in</Link>
      </p>
    </section>
  );
}
