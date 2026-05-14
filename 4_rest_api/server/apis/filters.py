from django_filters import FilterSet, filters

from .models import Classroom, School, Student, Teacher


class SchoolFilter(FilterSet):
    name = filters.CharFilter(lookup_expr="icontains")

    class Meta:
        model = School
        fields = ["name"]


class ClassroomFilter(FilterSet):
    school = filters.UUIDFilter()

    class Meta:
        model = Classroom
        fields = ["school"]


class PersonFilterMixin(FilterSet):
    firstname = filters.CharFilter(lookup_expr="icontains")
    lastname = filters.CharFilter(lookup_expr="icontains")


class TeacherFilter(PersonFilterMixin):
    school = filters.UUIDFilter(field_name="classrooms__school")
    classroom = filters.UUIDFilter(field_name="classrooms")

    class Meta:
        model = Teacher
        fields = ["school", "classroom", "firstname", "lastname", "gender"]


class StudentFilter(PersonFilterMixin):
    school = filters.UUIDFilter(field_name="classroom__school")
    classroom = filters.UUIDFilter(field_name="classroom")

    class Meta:
        model = Student
        fields = ["school", "classroom", "firstname", "lastname", "gender"]
