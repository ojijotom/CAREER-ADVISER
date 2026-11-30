
import re


SKILL_ALIASES = {
    "C Programming": ["c programming", "c language", "programming in c"],
    "C++": ["c++", "cpp"],
    "Cloud Computing": ["cloud computing", "cloud services", "aws", "azure", "gcp"],
    "Communication": ["communication", "communication skills", "verbal communication"],
    "Critical Thinking": ["critical thinking", "analytical thinking"],
    "CSS": ["css", "css3"],
    "Cybersecurity": ["cybersecurity", "cyber security", "information security"],
    "Data Analysis": ["data analysis", "data analytics", "analysing data", "analyzing data"],
    "Data Visualization": ["data visualization", "data visualisation", "visualization"],
    "Database Design": ["database design", "database modelling", "database modeling"],
    "Django": ["django"],
    "Git": ["git", "version control"],
    "HTML": ["html", "html5"],
    "Java": ["java", "java programming", "java language"],
    "JavaScript": ["javascript", "js programming"],
    "Linux": ["linux", "ubuntu", "unix"],
    "Machine Learning": ["machine learning", "ml models"],
    "MySQL": ["mysql"],
    "Networking": ["networking", "computer networks", "network administration"],
    "PHP": ["php"],
    "Problem Solving": ["problem solving", "problem-solving"],
    "Python": ["python", "python programming"],
    "React": ["react", "react.js", "reactjs"],
    "SQL": ["sql", "structured query language"],
    "Teamwork": ["teamwork", "team work", "collaboration"],
}


def _find_evidence(text, start, end, window=100):
    """Return a short excerpt surrounding a detected skill."""
    left = max(0, start - window)
    right = min(len(text), end + window)

    excerpt = text[left:right].strip()
    excerpt = re.sub(r"\s+", " ", excerpt)

    return excerpt[:250]


def extract_skills(text, catalogue):
    """
    Match document text against the existing skills catalogue.

    Only catalogue skills are returned.
    Proficiency and verification are not assigned.
    """
    if not text:
        return []

    normalized_text = text.lower()
    results = []

    for skill in catalogue:
        aliases = list(dict.fromkeys(
            [
                alias.strip().lower()
                for alias in (
                    SKILL_ALIASES.get(
                        skill.name,
                        [skill.name.lower()],
                    ) + (skill.aliases or [])
                )
                if alias and alias.strip()
            ]
        ))

        matches = []

        for alias in aliases:
            alias = alias.lower().strip()

            pattern = (
                r"(?<!\w)"
                + re.escape(alias)
                + r"(?!\w)"
            )

            match = re.search(pattern, normalized_text)

            if match:
                matches.append(
                    (match.start(), match.end(), alias)
                )

        if matches:
            start, end, matched_alias = min(
                matches,
                key=lambda item: item[0],
            )

            results.append({
                "skill": skill,
                "matched_alias": matched_alias,
                "evidence": _find_evidence(text, start, end),
            })

    return results

# Additional cross-industry skills considered for discovery.
# Existing catalogue skills are excluded from new discoveries.

DISCOVERABLE_SKILLS = {
    "Microsoft Excel": {
        "category": "Data Analysis",
        "aliases": ["microsoft excel", "ms excel", "excel spreadsheets"],
    },
    "Power BI": {
        "category": "Data Analysis",
        "aliases": ["power bi", "microsoft power bi"],
    },
    "Tableau": {
        "category": "Data Visualization",
        "aliases": ["tableau software"],
    },
    "SPSS": {
        "category": "Statistics",
        "aliases": ["spss", "statistical package for the social sciences"],
    },
    "Stata": {
        "category": "Statistics",
        "aliases": ["stata"],
    },
    "R Programming": {
        "category": "Programming",
        "aliases": ["r programming", "r language"],
    },
    "MATLAB": {
        "category": "Programming",
        "aliases": ["matlab"],
    },
    "Quantitative Research": {
        "category": "Research",
        "aliases": ["quantitative research", "quantitative methods"],
    },
    "Qualitative Research": {
        "category": "Research",
        "aliases": ["qualitative research", "qualitative methods"],
    },
    "Survey Design": {
        "category": "Research",
        "aliases": ["survey design", "questionnaire design", "designed questionnaires", "questionnaire development"],
    },
    "Data Collection": {
        "category": "Research",
        "aliases": ["data collection", "field data collection"],
    },
    "Statistical Analysis": {
        "category": "Statistics",
        "aliases": ["statistical analysis", "statistics analysis"],
    },
    "Research Methodology": {
        "category": "Research",
        "aliases": ["research methodology", "research methods"],
    },
    "Report Writing": {
        "category": "Communication",
        "aliases": ["report writing", "technical report writing"],
    },
    "Project Management": {
        "category": "Management",
        "aliases": ["project management"],
    },
    "Monitoring and Evaluation": {
        "category": "Management",
        "aliases": ["monitoring and evaluation", "m&e"],
    },
    "Financial Analysis": {
        "category": "Finance",
        "aliases": ["financial analysis"],
    },
    "Financial Reporting": {
        "category": "Finance",
        "aliases": ["financial reporting", "financial reports", "preparing financial reports", "preparation of financial reports"],
    },
    "Accounting": {
        "category": "Finance",
        "aliases": ["accounting", "financial accounting"],
    },
    "Bookkeeping": {
        "category": "Finance",
        "aliases": ["bookkeeping"],
    },
    "Budgeting": {
        "category": "Finance",
        "aliases": ["budgeting", "budget preparation"],
    },
    "Procurement": {
        "category": "Business",
        "aliases": ["procurement", "purchasing management"],
    },
    "Supply Chain Management": {
        "category": "Business",
        "aliases": ["supply chain management", "supply chain"],
    },
    "Human Resource Management": {
        "category": "Business",
        "aliases": ["human resource management", "human resources", "hr management"],
    },
    "Business Analysis": {
        "category": "Business",
        "aliases": ["business analysis", "business analyst skills"],
    },
    "Requirements Analysis": {
        "category": "Software Engineering",
        "aliases": ["requirements analysis", "requirements gathering"],
    },
    "Agile Methodology": {
        "category": "Software Engineering",
        "aliases": ["agile methodology", "agile development"],
    },
    "Scrum": {
        "category": "Software Engineering",
        "aliases": ["scrum framework", "scrum"],
    },
    "Docker": {
        "category": "IT Infrastructure",
        "aliases": ["docker", "containerization"],
    },
    "Kubernetes": {
        "category": "IT Infrastructure",
        "aliases": ["kubernetes"],
    },
    "REST API Development": {
        "category": "Software Engineering",
        "aliases": ["rest api development", "restful api development"],
    },
    "Digital Marketing": {
        "category": "Marketing",
        "aliases": ["digital marketing"],
    },
    "Search Engine Optimization": {
        "category": "Marketing",
        "aliases": ["search engine optimization", "seo"],
    },
    "Content Creation": {
        "category": "Marketing",
        "aliases": ["content creation", "content development"],
    },
    "Graphic Design": {
        "category": "Design",
        "aliases": ["graphic design"],
    },
    "AutoCAD": {
        "category": "Engineering",
        "aliases": ["autocad", "computer aided design"],
    },
    "Geographic Information Systems": {
        "category": "Geospatial",
        "aliases": ["geographic information systems", "gis"],
    },
    "ArcGIS": {
        "category": "Geospatial",
        "aliases": ["arcgis"],
    },
    "QGIS": {
        "category": "Geospatial",
        "aliases": ["qgis"],
    },
    "Teaching": {
        "category": "Education",
        "aliases": ["teaching", "classroom instruction"],
    },
    "Curriculum Development": {
        "category": "Education",
        "aliases": ["curriculum development", "curriculum design"],
    },
    "Lesson Planning": {
        "category": "Education",
        "aliases": ["lesson planning", "lesson preparation"],
    },
    "Patient Care": {
        "category": "Healthcare",
        "aliases": ["patient care", "patient support"],
    },
    "First Aid": {
        "category": "Healthcare",
        "aliases": ["first aid", "basic first aid"],
    },
    "Clinical Research": {
        "category": "Healthcare",
        "aliases": ["clinical research"],
    },
    "Laboratory Techniques": {
        "category": "Healthcare",
        "aliases": ["laboratory techniques", "lab techniques"],
    },
    "Customer Service": {
        "category": "Business",
        "aliases": ["customer service", "customer support"],
    },
    "Sales": {
        "category": "Business",
        "aliases": ["sales", "sales management"],
    },
    "Leadership": {
        "category": "Professional",
        "aliases": ["leadership", "team leadership"],
    },
    "Public Speaking": {
        "category": "Communication",
        "aliases": ["public speaking", "oral presentations"],
    },
    "Conflict Resolution": {
        "category": "Professional",
        "aliases": ["conflict resolution", "conflict management"],
    },
    "Time Management": {
        "category": "Professional",
        "aliases": ["time management"],
    },
    "Risk Management": {
        "category": "Management",
        "aliases": ["risk management"],
    },
    "Entrepreneurship": {
        "category": "Business",
        "aliases": ["entrepreneurship", "entrepreneurial skills"],
    },
}


def discover_skills(text, catalogue):
    """
    Identify known skill candidates not yet represented in the
    active catalogue. Results are proposals, not verified skills.
    """
    if not text:
        return []

    normalized_text = text.lower()
    existing_names = {
        re.sub(r"\s+", " ", skill.name.strip().lower())
        for skill in catalogue
    }

    results = []

    for name, details in DISCOVERABLE_SKILLS.items():
        normalized_name = name.strip().lower()

        if normalized_name in existing_names:
            continue

        aliases = details["aliases"] + [name.lower()]
        matches = []

        for alias in aliases:
            alias = alias.strip().lower()
            pattern = r"(?<!\w)" + re.escape(alias) + r"(?!\w)"

            match = re.search(pattern, normalized_text)

            if match:
                matches.append(
                    (match.start(), match.end(), alias)
                )

        if matches:
            start, end, matched_alias = min(
                matches,
                key=lambda item: item[0],
            )

            results.append({
                "name": name,
                "normalized_name": normalized_name,
                "category": details["category"],
                "aliases": details["aliases"],
                "matched_alias": matched_alias,
                "evidence": _find_evidence(text, start, end),
            })

    return results


