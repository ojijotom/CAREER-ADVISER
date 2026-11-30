import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";

export default function LandingPage() {
  return (
    <div className="landing-page">
  <Navbar />
      <main>
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">
              AI-BASED CAREER & SKILLS GAP ADVISER
            </span>

            <h1>
              Turn your academic journey into a <span>career pathway.</span>
            </h1>

            <p>
              Understand your skills, discover suitable career paths, identify
              your gaps and get evidence-based development recommendations.
            </p>

            <div className="hero-actions">
              <Link to="/register" className="primary-button">
                Get started
              </Link>
              <Link to="/login" className="secondary-button">
                Sign in
              </Link>
            </div>

            <div className="hero-trust">
              <span>Skills analysis</span>
              <span>Career matching</span>
              <span>Explainable recommendations</span>
            </div>
          </div>

          <div className="hero-panel">
            <div className="panel-header">
              <div>
                <span className="muted">Explore Career Intelligence</span>
                <h3>Discover your opportunities</h3>
              </div>
            </div>

            <div className="insight-box">
              <div>
                <strong>Explore before you sign up</strong>
                <p>
                  Discover careers, browse current vacancies and explore
                  in-demand skills.
                </p>
              </div>
            </div>

            <div className="mock-bars explore-links">
              <Link to="/jobs" className="explore-link">
                <span>Job opportunities</span>
                <strong>Browse jobs →</strong>
              </Link>

              <Link to="/student/careers" className="explore-link">
                <span>Career pathways</span>
                <strong>Explore careers →</strong>
              </Link>

              <Link to="/skills" className="explore-link">
                <span>Skills catalogue</span>
                <strong>Discover skills →</strong>
              </Link>
            </div>
          </div>
        </section>

        <section className="feature-section">
          <div className="section-heading">
            <span className="eyebrow">HOW IT WORKS</span>
            <h2>From student evidence to career direction</h2>
          </div>

          <div className="feature-grid">
            <div className="feature card">
              <span>01</span>
              <h3>Build your profile</h3>
              <p>
                Bring together your programme, courses, skills, projects and
                evidence.
              </p>
            </div>

            <div className="feature card">
              <span>02</span>
              <h3>Understand the market</h3>
              <p>
                Compare your profile with skills and requirements associated
                with career opportunities.
              </p>
            </div>

            <div className="feature card">
              <span>03</span>
              <h3>Close the gaps</h3>
              <p>
                Receive prioritized learning and practical development pathways.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

