
from django.core.management.base import BaseCommand
from api.models import Skill


SKILLS = [
    ("Python", "Programming", ["python programming"]),
    ("Java", "Programming", ["java programming"]),
    ("JavaScript", "Programming", ["js"]),
    ("TypeScript", "Programming", ["ts"]),
    ("C", "Programming", ["c programming"]),
    ("C++", "Programming", ["cpp"]),
    ("C#", "Programming", ["c sharp"]),
    ("PHP", "Programming", []),
    ("SQL", "Database", ["structured query language"]),
    ("HTML", "Web Development", ["html5"]),
    ("CSS", "Web Development", ["css3"]),
    ("React", "Web Development", ["react.js", "reactjs"]),
    ("Node.js", "Web Development", ["node", "nodejs"]),
    ("Django", "Web Development", ["django framework"]),
    ("Flask", "Web Development", ["flask framework"]),
    ("Laravel", "Web Development", ["laravel framework"]),
    ("REST API", "Web Development", ["restful api"]),
    ("MySQL", "Database", ["mysql database"]),
    ("MariaDB", "Database", []),
    ("PostgreSQL", "Database", ["postgres"]),
    ("MongoDB", "Database", ["mongo database"]),
    ("Git", "Tools", ["version control"]),
    ("GitHub", "Tools", ["github repositories"]),
    ("Docker", "DevOps", ["containerization"]),
    ("Linux", "Operating Systems", []),
    ("Windows", "Operating Systems", []),
    ("Software Testing", "Software Engineering", ["software test"]),
    ("Debugging", "Software Engineering", ["troubleshooting"]),
    ("Object-Oriented Programming", "Programming", ["oop"]),
    ("Data Structures", "Computer Science", []),
    ("Algorithms", "Computer Science", []),
    ("Data Analysis", "Data Science", ["data analytics"]),
    ("Machine Learning", "Artificial Intelligence", ["ml"]),
    ("Artificial Intelligence", "Artificial Intelligence", ["ai"]),
    ("Microsoft Excel", "Tools", ["excel", "spreadsheets"]),
    ("Power BI", "Data Science", ["powerbi"]),
    ("Statistics", "Data Science", []),
    ("Computer Networking", "Networking", ["networking"]),
    ("TCP/IP", "Networking", ["tcp ip"]),
    ("Cybersecurity", "Security", ["information security"]),
    ("Network Security", "Security", []),
    ("Communication", "Soft Skills", ["verbal communication"]),
    ("Teamwork", "Soft Skills", ["team collaboration"]),
    ("Problem Solving", "Soft Skills", ["problem-solving"]),
    ("Critical Thinking", "Soft Skills", []),
    ("Time Management", "Soft Skills", []),
    ("Leadership", "Soft Skills", []),
    ("Adaptability", "Soft Skills", []),
    ("Research", "Professional Skills", ["research skills"]),
    ("Project Management", "Professional Skills", []),
]


class Command(BaseCommand):
    help = "Populate the database with an initial skills catalogue."

    def handle(self, *args, **options):
        created = 0
        updated = 0

        for name, category, aliases in SKILLS:
            skill, was_created = Skill.objects.update_or_create(
                name=name,
                defaults={
                    "category": category,
                    "aliases": aliases,
                    "is_active": True,
                },
            )

            if was_created:
                created += 1
            else:
                updated += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"Skills catalogue ready. Created: {created}, updated: {updated}."
            )
        )
