from rest_framework import serializers

from .models import Classroom, School, Student, Teacher


# ===== Slim (nested) serializers — id + key identity only =====


class SchoolSlimSerializer(serializers.ModelSerializer):
    class Meta:
        model = School
        fields = ["id", "name", "abbreviation"]


class ClassroomSlimSerializer(serializers.ModelSerializer):
    school = SchoolSlimSerializer(read_only=True)

    class Meta:
        model = Classroom
        fields = ["id", "year", "room", "school"]


class TeacherSlimSerializer(serializers.ModelSerializer):
    class Meta:
        model = Teacher
        fields = ["id", "firstname", "lastname", "gender"]


class StudentSlimSerializer(serializers.ModelSerializer):
    class Meta:
        model = Student
        fields = ["id", "firstname", "lastname", "gender"]


# ===== School =====


class SchoolSerializer(serializers.ModelSerializer):
    class Meta:
        model = School
        fields = ["id", "name", "abbreviation", "address", "created_at", "updated_at"]
        read_only_fields = ["created_at", "updated_at"]


class SchoolDetailSerializer(SchoolSerializer):
    classroom_count = serializers.IntegerField(read_only=True)
    teacher_count = serializers.IntegerField(read_only=True)
    student_count = serializers.IntegerField(read_only=True)

    class Meta(SchoolSerializer.Meta):
        fields = SchoolSerializer.Meta.fields + [
            "classroom_count",
            "teacher_count",
            "student_count",
        ]


# ===== Classroom =====


class ClassroomSerializer(serializers.ModelSerializer):
    class Meta:
        model = Classroom
        fields = ["id", "year", "room", "school", "created_at", "updated_at"]
        read_only_fields = ["created_at", "updated_at"]


class ClassroomDetailSerializer(ClassroomSerializer):
    school = SchoolSlimSerializer(read_only=True)
    teachers = TeacherSlimSerializer(many=True, read_only=True)
    students = StudentSlimSerializer(many=True, read_only=True)

    class Meta(ClassroomSerializer.Meta):
        fields = ClassroomSerializer.Meta.fields + ["teachers", "students"]


# ===== Teacher =====


class TeacherSerializer(serializers.ModelSerializer):
    class Meta:
        model = Teacher
        fields = [
            "id",
            "firstname",
            "lastname",
            "gender",
            "classrooms",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at"]


class TeacherDetailSerializer(TeacherSerializer):
    classrooms = ClassroomSlimSerializer(many=True, read_only=True)


# ===== Student =====


class StudentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Student
        fields = [
            "id",
            "firstname",
            "lastname",
            "gender",
            "classroom",
            "position",
            "created_at",
            "updated_at",
        ]
        # position is managed by the classroom reorder endpoint, not direct
        # writes — keep it read-only on the regular Student CRUD surface.
        read_only_fields = ["position", "created_at", "updated_at"]


class StudentDetailSerializer(StudentSerializer):
    classroom = ClassroomSlimSerializer(read_only=True)
