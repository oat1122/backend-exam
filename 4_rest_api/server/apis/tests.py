from rest_framework import status
from rest_framework.test import APITestCase

from apis.models import Classroom, Gender, School, Student, Teacher


class BaseAPITestCase(APITestCase):
    """Shared fixture for all resource tests.

    Graph:
      s1 ── c1a ── t1 (M)  st1 (M, Smith)
       │     │
       │     └─ shared via M2M with t1
       │
       └── c1b ── t2 (F)  st2 (F, Doe)
      s2 ── c2a ── t1 (M, also)  st3 (M, Smith)
    """

    @classmethod
    def setUpTestData(cls):
        cls.s1 = School.objects.create(name="Alpha Academy", abbreviation="AA", address="Bangkok")
        cls.s2 = School.objects.create(name="Beta School", abbreviation="BB", address="Chiang Mai")
        cls.c1a = Classroom.objects.create(school=cls.s1, year=1, room=1)
        cls.c1b = Classroom.objects.create(school=cls.s1, year=2, room=1)
        cls.c2a = Classroom.objects.create(school=cls.s2, year=1, room=1)

        cls.t1 = Teacher.objects.create(firstname="John", lastname="Smith", gender=Gender.MALE)
        cls.t1.classrooms.set([cls.c1a, cls.c2a])
        cls.t2 = Teacher.objects.create(firstname="Jane", lastname="Doe", gender=Gender.FEMALE)
        cls.t2.classrooms.set([cls.c1b])

        cls.st1 = Student.objects.create(firstname="Adam", lastname="Smith", gender=Gender.MALE, classroom=cls.c1a)
        cls.st2 = Student.objects.create(firstname="Anna", lastname="Doe", gender=Gender.FEMALE, classroom=cls.c1b)
        cls.st3 = Student.objects.create(firstname="Brian", lastname="Smith", gender=Gender.MALE, classroom=cls.c2a)

    def setUp(self):
        self.client.defaults["HTTP_ACCEPT"] = "application/json"


# ====================== School ======================


class SchoolAPITests(BaseAPITestCase):
    url = "/api/v1/school/"

    def test_list_returns_paginated_envelope(self):
        r = self.client.get(self.url)
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        body = r.json()
        self.assertIn("count", body)
        self.assertIn("results", body)
        self.assertEqual(body["count"], 2)

    def test_create(self):
        r = self.client.post(self.url, {"name": "Gamma", "abbreviation": "GG", "address": "addr"}, format="json")
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)
        self.assertTrue(School.objects.filter(name="Gamma").exists())

    def test_retrieve_includes_counts(self):
        r = self.client.get(f"{self.url}{self.s1.id}/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        body = r.json()
        self.assertEqual(body["classroom_count"], 2)   # c1a + c1b
        self.assertEqual(body["teacher_count"], 2)     # t1 (via c1a) + t2 (via c1b)
        self.assertEqual(body["student_count"], 2)     # st1 + st2

    def test_update(self):
        r = self.client.patch(f"{self.url}{self.s1.id}/", {"address": "Updated"}, format="json")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.s1.refresh_from_db()
        self.assertEqual(self.s1.address, "Updated")

    def test_delete(self):
        r = self.client.delete(f"{self.url}{self.s2.id}/")
        self.assertEqual(r.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(School.objects.filter(id=self.s2.id).exists())

    def test_filter_name_icontains(self):
        r = self.client.get(f"{self.url}?name=alpha")
        self.assertEqual(r.json()["count"], 1)
        r = self.client.get(f"{self.url}?name=ACADEMY")  # case-insensitive
        self.assertEqual(r.json()["count"], 1)


# ====================== Classroom ======================


class ClassroomAPITests(BaseAPITestCase):
    url = "/api/v1/classroom/"

    def test_list(self):
        r = self.client.get(self.url)
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertEqual(r.json()["count"], 3)

    def test_create(self):
        r = self.client.post(self.url, {"year": 3, "room": 2, "school": str(self.s1.id)}, format="json")
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)

    def test_retrieve_includes_teachers_and_students(self):
        r = self.client.get(f"{self.url}{self.c1a.id}/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        body = r.json()
        self.assertEqual(body["school"]["abbreviation"], "AA")
        self.assertEqual([t["firstname"] for t in body["teachers"]], ["John"])
        self.assertEqual([s["firstname"] for s in body["students"]], ["Adam"])

    def test_update(self):
        r = self.client.patch(f"{self.url}{self.c1a.id}/", {"room": 9}, format="json")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.c1a.refresh_from_db()
        self.assertEqual(self.c1a.room, 9)

    def test_delete(self):
        r = self.client.delete(f"{self.url}{self.c2a.id}/")
        self.assertEqual(r.status_code, status.HTTP_204_NO_CONTENT)

    def test_filter_by_school(self):
        r = self.client.get(f"{self.url}?school={self.s1.id}")
        self.assertEqual(r.json()["count"], 2)


# ====================== Classroom reorder action ======================


class ClassroomReorderTests(BaseAPITestCase):
    """Covers POST /api/v1/classroom/<id>/reorder/ — bulk-set student positions."""

    def url(self, classroom_id):
        return f"/api/v1/classroom/{classroom_id}/reorder/"

    def setUp(self):
        super().setUp()
        # Add a couple more students to c1a so we have order to test against.
        self.extra_b = Student.objects.create(
            firstname="Eli", lastname="Brown", gender=Gender.MALE, classroom=self.c1a,
        )
        self.extra_c = Student.objects.create(
            firstname="Fay", lastname="Cole", gender=Gender.FEMALE, classroom=self.c1a,
        )

    def test_reorder_success_updates_positions(self):
        ids = [str(self.extra_c.id), str(self.st1.id), str(self.extra_b.id)]
        r = self.client.post(self.url(self.c1a.id), {"student_ids": ids}, format="json")
        self.assertEqual(r.status_code, status.HTTP_204_NO_CONTENT)

        ordered = list(self.c1a.students.order_by("position"))
        self.assertEqual([str(s.id) for s in ordered], ids)
        self.assertEqual([s.position for s in ordered], [0, 1, 2])

    def test_reorder_missing_student_returns_400(self):
        # Drop st1 from the payload.
        ids = [str(self.extra_b.id), str(self.extra_c.id)]
        r = self.client.post(self.url(self.c1a.id), {"student_ids": ids}, format="json")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

    def test_reorder_foreign_student_returns_400(self):
        # st2 belongs to c1b, not c1a — should be rejected.
        ids = [
            str(self.st1.id),
            str(self.extra_b.id),
            str(self.extra_c.id),
            str(self.st2.id),
        ]
        r = self.client.post(self.url(self.c1a.id), {"student_ids": ids}, format="json")
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)

    def test_reorder_invalid_body_returns_400(self):
        r = self.client.post(
            self.url(self.c1a.id), {"student_ids": "not-a-list"}, format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)


# ====================== Teacher ======================


class TeacherAPITests(BaseAPITestCase):
    url = "/api/v1/teacher/"

    def test_list(self):
        r = self.client.get(self.url)
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertEqual(r.json()["count"], 2)

    def test_create_with_m2m_classrooms(self):
        r = self.client.post(
            self.url,
            {"firstname": "New", "lastname": "Guy", "gender": "M", "classrooms": [str(self.c1a.id)]},
            format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)
        teacher = Teacher.objects.get(id=r.json()["id"])
        self.assertEqual(list(teacher.classrooms.values_list("id", flat=True)), [self.c1a.id])

    def test_retrieve_includes_classrooms_with_school(self):
        r = self.client.get(f"{self.url}{self.t1.id}/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        body = r.json()
        self.assertEqual(len(body["classrooms"]), 2)
        schools = sorted(c["school"]["abbreviation"] for c in body["classrooms"])
        self.assertEqual(schools, ["AA", "BB"])

    def test_update(self):
        r = self.client.patch(f"{self.url}{self.t1.id}/", {"lastname": "Smithers"}, format="json")
        self.assertEqual(r.status_code, status.HTTP_200_OK)

    def test_delete(self):
        r = self.client.delete(f"{self.url}{self.t2.id}/")
        self.assertEqual(r.status_code, status.HTTP_204_NO_CONTENT)

    def test_filter_by_school_uses_distinct(self):
        # t1 has 2 classrooms in s1 setup? No, only c1a in s1. Re-add c1b to t1 to verify distinct.
        self.t1.classrooms.add(self.c1b)
        r = self.client.get(f"{self.url}?school={self.s1.id}")
        # t1 (via c1a + c1b) and t2 (via c1b) — must be 2 unique, not 3
        self.assertEqual(r.json()["count"], 2)

    def test_filter_by_classroom(self):
        r = self.client.get(f"{self.url}?classroom={self.c1a.id}")
        self.assertEqual(r.json()["count"], 1)

    def test_filter_by_firstname_icontains(self):
        r = self.client.get(f"{self.url}?firstname=jo")  # John, not Jane
        self.assertEqual(r.json()["count"], 1)

    def test_filter_by_lastname_icontains(self):
        r = self.client.get(f"{self.url}?lastname=DOE")
        self.assertEqual(r.json()["count"], 1)

    def test_filter_by_gender(self):
        r = self.client.get(f"{self.url}?gender=F")
        self.assertEqual(r.json()["count"], 1)


# ====================== Student ======================


class StudentAPITests(BaseAPITestCase):
    url = "/api/v1/student/"

    def test_list(self):
        r = self.client.get(self.url)
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        self.assertEqual(r.json()["count"], 3)

    def test_create(self):
        r = self.client.post(
            self.url,
            {"firstname": "New", "lastname": "Kid", "gender": "M", "classroom": str(self.c1a.id)},
            format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)

    def test_retrieve_includes_classroom_nested(self):
        r = self.client.get(f"{self.url}{self.st1.id}/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        body = r.json()
        self.assertEqual(body["classroom"]["school"]["abbreviation"], "AA")
        self.assertEqual(body["classroom"]["year"], 1)

    def test_update(self):
        r = self.client.patch(f"{self.url}{self.st1.id}/", {"lastname": "Smithy"}, format="json")
        self.assertEqual(r.status_code, status.HTTP_200_OK)

    def test_delete(self):
        r = self.client.delete(f"{self.url}{self.st3.id}/")
        self.assertEqual(r.status_code, status.HTTP_204_NO_CONTENT)

    def test_filter_by_school(self):
        r = self.client.get(f"{self.url}?school={self.s1.id}")
        self.assertEqual(r.json()["count"], 2)  # st1 + st2

    def test_filter_by_classroom(self):
        r = self.client.get(f"{self.url}?classroom={self.c1a.id}")
        self.assertEqual(r.json()["count"], 1)

    def test_filter_by_firstname_icontains(self):
        r = self.client.get(f"{self.url}?firstname=an")  # Anna + Brian both contain 'an'
        self.assertEqual(r.json()["count"], 2)
        r = self.client.get(f"{self.url}?firstname=ADAM")  # exact (case-insensitive)
        self.assertEqual(r.json()["count"], 1)

    def test_filter_by_lastname_icontains(self):
        r = self.client.get(f"{self.url}?lastname=SMITH")
        self.assertEqual(r.json()["count"], 2)  # Adam Smith + Brian Smith

    def test_filter_by_gender(self):
        r = self.client.get(f"{self.url}?gender=M")
        self.assertEqual(r.json()["count"], 2)

    def test_filter_combined(self):
        r = self.client.get(f"{self.url}?school={self.s1.id}&gender=F")
        self.assertEqual(r.json()["count"], 1)


# ====================== Performance: N+1 budget ======================


class QueryBudgetTests(BaseAPITestCase):
    """Lock query counts on list endpoints to catch N+1 regressions."""

    def test_school_list_query_budget(self):
        # 1 COUNT + 1 SELECT with annotations
        with self.assertNumQueries(2):
            self.client.get("/api/v1/school/")

    def test_classroom_list_query_budget(self):
        # 1 COUNT + 1 SELECT with school join
        with self.assertNumQueries(2):
            self.client.get("/api/v1/classroom/")

    def test_teacher_list_query_budget(self):
        # 1 COUNT + 1 SELECT (distinct) + prefetch classrooms + prefetch schools
        with self.assertNumQueries(4):
            self.client.get("/api/v1/teacher/")

    def test_student_list_query_budget(self):
        # 1 COUNT + 1 SELECT with classroom__school join
        with self.assertNumQueries(2):
            self.client.get("/api/v1/student/")
