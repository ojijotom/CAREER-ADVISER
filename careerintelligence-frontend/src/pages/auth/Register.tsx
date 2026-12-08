import { useState, useEffect, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth, roleHome, type UserRole } from "../../auth/AuthContext";
import {
  registerAccount,
  verifyEmailOTP,
  resendEmailOTP,
  getPublicUniversities,
  type PublicUniversity,
} from "../../api";

const roleOptions: {
  value: UserRole;
  title: string;
  description: string;
  icon: string;
}[] = [
  {
    value: "student",
    title: "Student",
    description: "Discover careers, identify skill gaps and build employable skills.",
    icon: "\u{1F393}",
  },
  {
    value: "employer",
    title: "Employer",
    description: "Post jobs, discover talent and match candidates by skills.",
    icon: "\u{1F4BC}",
  },
  {
    value: "university",
    title: "University / Career Adviser",
    description: "Support students and monitor employability outcomes.",
    icon: "\u{1F3DB}\uFE0F",
  },
];

export default function Register() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn } = useAuth();

  const [role, setRole] = useState<UserRole>("student");
  const [username, setUsername] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [institution, setInstitution] = useState("");
  const [universities, setUniversities] = useState<PublicUniversity[]>([]);
  const [selectedUniversity, setSelectedUniversity] = useState("");
  const [universitiesLoading, setUniversitiesLoading] = useState(true);
  const [universitiesError, setUniversitiesError] = useState("");
  const [programme, setProgramme] = useState("");
  const [educationLevel, setEducationLevel] = useState("");
  const [graduationYear, setGraduationYear] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [verificationRequired, setVerificationRequired] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [pendingApproval, setPendingApproval] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState("");

  useEffect(() => {
    if (!success) return;

    const timeout = window.setTimeout(() => {
      setSuccess("");
    }, 6000);

    return () => window.clearTimeout(timeout);
  }, [success]);
  useEffect(() => {
    let active = true;

    getPublicUniversities()
      .then((data) => {
        if (active) setUniversities(data);
      })
      .catch(() => {
        if (active) {
          setUniversitiesError("Universities could not be loaded. You can register and join one later.");
        }
      })
      .finally(() => {
        if (active) setUniversitiesLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setLoading(true);

    const payload: Record<string, string | number> = {
      username: username.trim(),
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      email: email.trim(),
      password,
      password_confirm: confirmPassword,
      role,
    };

    if (phoneNumber.trim()) {
      payload.phone_number = phoneNumber.trim();
    }

    if (role === "student") {
      payload.programme = programme.trim();
      payload.education_level = educationLevel;
      if (selectedUniversity) {
        payload.university_id = Number(selectedUniversity);
      }
      if (graduationYear) payload.graduation_year = graduationYear;
    } else if (role === "employer") {
      payload.company_name = institution.trim();
    } else {
      payload.institution_name = institution.trim();
    }

    try {
      const result = await registerAccount(payload);
      const profile = result.user;
      if (result.verification_required || result.pending_verification) {
        setVerificationRequired(true);
        setVerificationEmail(result.email || profile.email);
        setOtp("");
        setVerificationMessage(
          result.email_sent === false
            ? "Your account was created, but the email could not be delivered. Please use Resend code."
            : result.message
        );
        return;
      }
      if (profile.role === "student" && !result.tokens) {
        navigate("/login", {
          replace: true,
          state: {
            registrationSuccess:
              result.message ||
              "Your student account has been created. Please sign in.",
          },
        });
        return;
      }

      if (!result.tokens) {
        throw new Error("Registration completed, but login tokens were not returned.");
      }

      const fullName =
        `${profile.first_name} ${profile.last_name}`.trim() ||
        profile.username;

      signIn(
        {
          id: profile.id,
          username: profile.username,
          name: fullName,
          email: profile.email,
          role: profile.role,
          organisation: role === "student" ? undefined : institution.trim(),
          phone_number: profile.phone_number,
        },
        result.tokens,
      );

      const redirectTo = location.state?.from?.pathname;
      if (
        profile.role === "student" &&
        redirectTo &&
        redirectTo.startsWith("/jobs/")
      ) {
        navigate(redirectTo, { replace: true });
      } else {
        navigate(roleHome(profile.role), { replace: true });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Registration failed. Please check your details and try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmail = async () => {
    setError("");
    setVerificationMessage("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Enter the six-digit verification code.");
      return;
    }

    setVerifying(true);

    try {
      const result = await verifyEmailOTP(verificationEmail, otp);
      const profile = result.user;

      if (result.pending_approval) {
        setPendingApproval(true);
        setVerificationMessage(
          result.message || "Your email is verified. Your university account is awaiting administrator approval."
        );
        return;
      }

      if (!result.tokens) {
        throw new Error("Email verified, but login tokens were not returned. Please contact support.");
      }

      const fullName =
        `${profile.first_name} ${profile.last_name}`.trim() ||
        profile.username;

      signIn(
        {
          id: profile.id,
          username: profile.username,
          name: fullName,
          email: profile.email,
          role: profile.role,
          organisation: profile.role === "student" ? undefined : institution.trim(),
          phone_number: profile.phone_number,
        },
        result.tokens,
      );

      const redirectTo = location.state?.from?.pathname;

      if (
        profile.role === "student" &&
        redirectTo &&
        redirectTo.startsWith("/jobs/")
      ) {
        navigate(redirectTo, { replace: true });
      } else {
        navigate(roleHome(profile.role), { replace: true });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Verification failed. Please try again."
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleResendCode = async () => {
    setError("");
    setVerificationMessage("");
    setResending(true);

    try {
      const result = await resendEmailOTP(verificationEmail);
      setVerificationMessage(result.message);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not resend the verification code. Please try again."
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <section className="auth-card register-card">
      <div className="auth-heading">
        <span className="eyebrow">CREATE YOUR ACCOUNT</span>
        <h1>Get started</h1>
        <p>Choose how you will use Career Intelligence.</p>
      </div>

      {!verificationRequired && (
      <>
      <div className="role-grid">
        {roleOptions.map((option) => (
          <button
            type="button"
            key={option.value}
              data-voice-role={option.value}
            className={`role-card ${role === option.value ? "selected" : ""}`}
            onClick={() => {
              setRole(option.value);
              setError("");
    setSuccess("");
            }}
          >
            <span className="role-icon">{option.icon}</span>
            <strong>{option.title}</strong>
            <span>{option.description}</span>
          </button>
        ))}
      </div>

      {success && (
        <div className="registration-toast" role="status">
          <div className="registration-toast-icon">?</div>
          <div className="registration-toast-content">
            <strong>Registration submitted</strong>
            <p>{success} You can sign in after approval.</p>
          </div>
          <button
            type="button"
            className="registration-toast-close"
            aria-label="Dismiss notification"
            onClick={() => setSuccess("")}
          >
            ï¿½
          </button>
        </div>
      )}
      <form onSubmit={handleSubmit} className="form">
        <div className="two-inputs">
          <label>
            First name
            <input
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Alex"
              required
            />
          </label>

          <label>
            Last name
            <input
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Student"
              required
            />
          </label>
        </div>

        <label>
          Username
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Choose a username"
            autoComplete="username"
            required
          />
        </label>

        <label>
          Email address
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
        </label>

        <label>
          Phone number (optional)
          <input
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            type="tel"
            placeholder="0712345678"
          />
        </label>

        {role === "student" && (
          <>
            <label>
              Education level
              <select
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value)}
                required
              >
                <option value="">Select your education level</option>
                <option value="Certificate">Certificate</option>
                <option value="Diploma">Diploma</option>
                <option value="Higher Diploma">Higher Diploma</option>
                <option value="Undergraduate">Undergraduate</option>
                <option value="Postgraduate Diploma">Postgraduate Diploma</option>
                <option value="Master's Degree">Master's Degree</option>
                <option value="Doctorate (PhD)">Doctorate (PhD)</option>
                <option value="Other">Other</option>
              </select>
            </label>

            <label>
              Programme / Course
              <input
                value={programme}
                onChange={(e) => setProgramme(e.target.value)}
                placeholder="e.g. Diploma in Information Technology"
                required
              />
            </label>

            <label>
              Expected graduation year
              <input
                type="number"
                min="1950"
                max="2100"
                value={graduationYear}
                onChange={(e) => setGraduationYear(e.target.value)}
                placeholder="e.g. 2027"
              />
            </label>
            <label>
              University / Institution (optional)
              <select
                value={selectedUniversity}
                onChange={(e) => setSelectedUniversity(e.target.value)}
              >
                <option value="">Not affiliated / Choose later</option>
                {universities.map((university) => (
                  <option key={university.id} value={university.id}>
                    {university.institution_name}
                    {university.location ? ` — ${university.location}` : ""}
                  </option>
                ))}
              </select>
              {universitiesLoading && <small>Loading verified universities...</small>}
              {universitiesError && <small>{universitiesError}</small>}
              {!universitiesLoading && !universitiesError && universities.length === 0 && (
                <small>No verified universities are currently available. You can join one later.</small>
              )}
            </label>
          </>
        )}

        {role === "employer" && (
          <label>
            Company / Organisation
            <input
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="Your company"
              required
            />
          </label>
        )}

        {role === "university" && (
          <label>
            University / Institution
            <input
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="Your university"
              required
            />
          </label>
        )}

        <label>
          Password
          <div className="password-input-wrapper">
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type={showPassword ? "text" : "password"}
              placeholder="Create a password"
              autoComplete="new-password"
              minLength={8}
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

        <label>
          Confirm password
          <div className="password-input-wrapper">
            <input
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              type={showConfirmPassword ? "text" : "password"}
              placeholder="Enter your password again"
              autoComplete="new-password"
              minLength={8}
              required
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowConfirmPassword((visible) => !visible)}
              aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
              aria-pressed={showConfirmPassword}
            >
              {showConfirmPassword ? (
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

        {error && <div className="auth-error">{error}</div>}

        <button
          className="primary-button full"
          type="submit"
          disabled={loading}
        >
          {loading
            ? "Creating account..."
            : `Create ${roleOptions.find((r) => r.value === role)?.title} account`}
        </button>
      </form>
      </>
      )}

      {verificationRequired && (
        <div className="form email-verification-panel">
          {pendingApproval ? (
            <div role="status">
              <h2>Email verified successfully</h2>
              <p>{verificationMessage}</p>
              <p>Your university account will become accessible after administrator approval.</p>
            </div>
          ) : (
            <>
              <h2>Verify your email address</h2>
              <p>
                Enter the six-digit code sent to <strong>{verificationEmail}</strong>.
                The code expires after 10 minutes.
              </p>

              {verificationMessage && (
                <div className="registration-toast" role="status">
                  {verificationMessage}
                </div>
              )}

              <label>
                Six-digit verification code
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otp}
                  onChange={(event) =>
                    setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="Enter 6-digit code"
                  required
                />
              </label>

              {error && <div className="auth-error" role="alert">{error}</div>}

              <button
                className="primary-button full"
                type="button"
                onClick={handleVerifyEmail}
                disabled={verifying || otp.length !== 6}
              >
                {verifying ? "Verifying..." : "Verify email"}
              </button>

              <button
                className="primary-button full"
                type="button"
                onClick={handleResendCode}
                disabled={resending || verifying}
              >
                {resending ? "Sending..." : "Resend verification code"}
              </button>
            </>
          )}
        </div>
      )}

      <p className="auth-switch">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </section>
  );
}








