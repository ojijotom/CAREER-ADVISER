import { Link } from "react-router-dom";
import type { Career } from "../api";

export default function CareerCard({ career }: { career: Career }) {
  return (
    <article className="card career-card">
      <div className="card-top">
        <div className="icon-box">?</div>
        <span className="badge">{career.industry || "Career path"}</span>
      </div>

      <h3>{career.title}</h3>
      <p>{career.description || "Explore this career path and its required skills."}</p>

      {career.education_level && (
        <div className="career-education">
          <span>Education</span>
          <strong>{career.education_level}</strong>
        </div>
      )}

      <div className="skill-chips">
        {career.skill_requirements.slice(0, 4).map((skill) => (
          <span key={skill.id}>{skill.skill_name}</span>
        ))}
      </div>

      <Link to={`/careers/${career.id}`} className="text-link">
        Explore career ?
      </Link>
    </article>
  );
}

