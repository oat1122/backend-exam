from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apis.filters import ClassroomFilter
from apis.models import Classroom, Student
from apis.serializers import ClassroomDetailSerializer, ClassroomSerializer


class ClassroomViewSet(viewsets.ModelViewSet):
    queryset = Classroom.objects.all()
    serializer_class = ClassroomSerializer
    filterset_class = ClassroomFilter

    def get_queryset(self):
        qs = Classroom.objects.select_related("school")
        if self.action == "retrieve":
            qs = qs.prefetch_related("teachers", "students")
        return qs

    def get_serializer_class(self):
        if self.action == "retrieve":
            return ClassroomDetailSerializer
        return ClassroomSerializer

    @action(detail=True, methods=["post"])
    def reorder(self, request, pk=None):
        """Bulk-update student positions inside this classroom.

        Body: { "student_ids": [<uuid>, ...] }  → position = index in array.

        Validates that the submitted set matches the classroom's current
        students exactly (no missing, no extras) — guards against stale
        client state and accidental cross-classroom writes.
        """
        classroom = self.get_object()
        raw_ids = request.data.get("student_ids")
        if not isinstance(raw_ids, list):
            return Response(
                {"detail": "student_ids must be a list."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Normalize to strings for set comparison (UUID vs str hazards).
        submitted = [str(x) for x in raw_ids]
        current = {str(s) for s in classroom.students.values_list("id", flat=True)}
        if current != set(submitted):
            return Response(
                {
                    "detail": (
                        "student_ids must match the classroom's current students "
                        "exactly (no missing, no extras)."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        students = classroom.students.in_bulk(submitted)
        by_id = {str(k): v for k, v in students.items()}
        to_update = []
        for i, sid in enumerate(submitted):
            student = by_id[sid]
            student.position = i
            to_update.append(student)
        Student.objects.bulk_update(to_update, ["position"])
        return Response(status=status.HTTP_204_NO_CONTENT)
