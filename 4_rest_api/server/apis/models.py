from django.db import models
from django.db.models import Count
from uuid6 import uuid7


class BaseModel(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid7, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True
        ordering = ["-created_at"]


class Gender(models.TextChoices):
    MALE = "M", "Male"
    FEMALE = "F", "Female"


class SchoolQuerySet(models.QuerySet):
    def with_counts(self):
        return self.annotate(
            classroom_count=Count("classrooms", distinct=True),
            teacher_count=Count("classrooms__teachers", distinct=True),
            student_count=Count("classrooms__students", distinct=True),
        ).order_by("-created_at")


class School(BaseModel):
    name = models.CharField(max_length=200)
    abbreviation = models.CharField(max_length=20)
    address = models.TextField(blank=True)

    objects = SchoolQuerySet.as_manager()

    def __str__(self):
        return self.name


class Classroom(BaseModel):
    year = models.PositiveSmallIntegerField()
    room = models.PositiveSmallIntegerField()
    school = models.ForeignKey(
        School,
        on_delete=models.CASCADE,
        related_name="classrooms",
    )

    class Meta(BaseModel.Meta):
        ordering = ["school", "year", "room"]
        constraints = [
            models.UniqueConstraint(
                fields=["school", "year", "room"],
                name="unique_classroom_per_school",
            )
        ]

    def __str__(self):
        return f"{self.year}/{self.room}"


class Teacher(BaseModel):
    firstname = models.CharField(max_length=100, db_index=True)
    lastname = models.CharField(max_length=100, db_index=True)
    gender = models.CharField(max_length=1, choices=Gender.choices, db_index=True)
    classrooms = models.ManyToManyField(
        Classroom,
        related_name="teachers",
        blank=True,
    )

    def __str__(self):
        return f"{self.firstname} {self.lastname}"


class Student(BaseModel):
    firstname = models.CharField(max_length=100, db_index=True)
    lastname = models.CharField(max_length=100, db_index=True)
    gender = models.CharField(max_length=1, choices=Gender.choices, db_index=True)
    classroom = models.ForeignKey(
        Classroom,
        on_delete=models.CASCADE,
        related_name="students",
    )
    # Display order inside a classroom. Updated via the classroom reorder
    # endpoint. Duplicate values are tolerated — created_at breaks ties.
    position = models.PositiveIntegerField(default=0, db_index=True)

    class Meta(BaseModel.Meta):
        ordering = ["classroom", "position", "created_at"]

    def __str__(self):
        return f"{self.firstname} {self.lastname}"
