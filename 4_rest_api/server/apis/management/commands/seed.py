import random

from django.core.management.base import BaseCommand
from django.db import transaction

from apis.models import Classroom, Gender, School, Student, Teacher


SCHOOLS = [
    {
        "name": "โรงเรียนสาธิตจุฬาลงกรณ์มหาวิทยาลัย",
        "abbreviation": "สธจ.",
        "address": "254 ถนนพญาไท แขวงวังใหม่ เขตปทุมวัน กรุงเทพฯ 10330",
    },
    {
        "name": "โรงเรียนเตรียมอุดมศึกษา",
        "abbreviation": "ต.อ.",
        "address": "227 ถนนพญาไท แขวงปทุมวัน เขตปทุมวัน กรุงเทพฯ 10330",
    },
    {
        "name": "โรงเรียนสวนกุหลาบวิทยาลัย",
        "abbreviation": "ส.ก.",
        "address": "88 ถนนตรีเพชร แขวงวังบูรพาภิรมย์ เขตพระนคร กรุงเทพฯ 10200",
    },
    {
        "name": "โรงเรียนบดินทรเดชา (สิงห์ สิงหเสนี)",
        "abbreviation": "บ.ด.",
        "address": "40 ซอยรามคำแหง 43/1 แขวงพลับพลา เขตวังทองหลาง กรุงเทพฯ 10310",
    },
]

TEACHER_FIRSTNAMES_M = ["สมชาย", "ประสิทธิ์", "วิชัย", "อนันต์", "ธนากร", "พิชัย", "ศักดา", "ณรงค์"]
TEACHER_FIRSTNAMES_F = ["สมหญิง", "มาลี", "นภา", "ปราณี", "วันดี", "อรอนงค์", "สุภาพ", "จันทร์เพ็ญ"]
TEACHER_LASTNAMES = [
    "ใจดี", "รักเรียน", "ศรีสุข", "ทองคำ", "ดวงดี", "วงศ์ใหญ่",
    "พงษ์ไทย", "สมบูรณ์", "เจริญรัตน์", "บุญมี",
]

STUDENT_FIRSTNAMES_M = [
    "ปกรณ์", "ธีรภัทร", "ภูมิ", "ชนาธิป", "พีรพัฒน์", "กิตติพงษ์",
    "ธนกฤต", "ภาณุพงศ์", "ศุภกร", "ณัฐวุฒิ", "เจตน์", "ธนวัฒน์",
]
STUDENT_FIRSTNAMES_F = [
    "ปาริชาติ", "ณัฐธิดา", "พิมพ์ชนก", "ศิริพร", "กชกร", "ชนิดาภา",
    "ปิยะดา", "อรปรียา", "ธนพร", "ขวัญฤดี", "ภัทรวดี", "สิริกร",
]
STUDENT_LASTNAMES = [
    "เพชรงาม", "สายทอง", "ทองดี", "เกษมสุข", "ศรีสมร", "พิทักษ์ไทย",
    "วรสาร", "สง่างาม", "เรืองรอง", "ภักดี", "ชัยวงศ์", "พันธ์ทอง",
]


class Command(BaseCommand):
    help = "Seed the database with sample schools, classrooms, teachers, and students."

    def add_arguments(self, parser):
        parser.add_argument(
            "--clear",
            action="store_true",
            help="Delete all existing data before seeding.",
        )
        parser.add_argument(
            "--seed",
            type=int,
            default=42,
            help="Random seed for reproducible output (default: 42).",
        )
        parser.add_argument(
            "--students-per-classroom",
            type=int,
            default=8,
            help="Number of students per classroom (default: 8).",
        )
        parser.add_argument(
            "--teachers-per-school",
            type=int,
            default=10,
            help="Number of teachers created per school (default: 10).",
        )

    @transaction.atomic
    def handle(self, *args, **opts):
        rng = random.Random(opts["seed"])

        if opts["clear"]:
            self.stdout.write("Clearing existing data…")
            Student.objects.all().delete()
            Teacher.objects.all().delete()
            Classroom.objects.all().delete()
            School.objects.all().delete()

        schools = [School(**s) for s in SCHOOLS]
        School.objects.bulk_create(schools)
        self.stdout.write(self.style.SUCCESS(f"Created {len(schools)} schools."))

        classrooms = []
        for school in schools:
            for year in range(1, 7):
                for room in range(1, 3):
                    classrooms.append(Classroom(school=school, year=year, room=room))
        Classroom.objects.bulk_create(classrooms)
        self.stdout.write(self.style.SUCCESS(f"Created {len(classrooms)} classrooms."))

        teachers = []
        for school in schools:
            for _ in range(opts["teachers_per_school"]):
                gender = rng.choice([Gender.MALE, Gender.FEMALE])
                first_pool = (
                    TEACHER_FIRSTNAMES_M if gender == Gender.MALE else TEACHER_FIRSTNAMES_F
                )
                teachers.append(
                    Teacher(
                        firstname=rng.choice(first_pool),
                        lastname=rng.choice(TEACHER_LASTNAMES),
                        gender=gender,
                    )
                )
        Teacher.objects.bulk_create(teachers)
        self.stdout.write(self.style.SUCCESS(f"Created {len(teachers)} teachers."))

        school_classrooms = {s.id: [c for c in classrooms if c.school_id == s.id] for s in schools}
        teacher_idx = 0
        through_rows = []
        for school in schools:
            school_teachers = teachers[teacher_idx : teacher_idx + opts["teachers_per_school"]]
            teacher_idx += opts["teachers_per_school"]
            for teacher in school_teachers:
                k = rng.randint(1, 3)
                assigned = rng.sample(school_classrooms[school.id], k=k)
                for classroom in assigned:
                    through_rows.append(
                        Teacher.classrooms.through(teacher_id=teacher.id, classroom_id=classroom.id)
                    )
        Teacher.classrooms.through.objects.bulk_create(through_rows)
        self.stdout.write(self.style.SUCCESS(f"Linked {len(through_rows)} teacher-classroom links."))

        students = []
        for classroom in classrooms:
            for _ in range(opts["students_per_classroom"]):
                gender = rng.choice([Gender.MALE, Gender.FEMALE])
                first_pool = (
                    STUDENT_FIRSTNAMES_M if gender == Gender.MALE else STUDENT_FIRSTNAMES_F
                )
                students.append(
                    Student(
                        firstname=rng.choice(first_pool),
                        lastname=rng.choice(STUDENT_LASTNAMES),
                        gender=gender,
                        classroom=classroom,
                    )
                )
        Student.objects.bulk_create(students)
        self.stdout.write(self.style.SUCCESS(f"Created {len(students)} students."))

        self.stdout.write(self.style.SUCCESS("Seed complete."))
