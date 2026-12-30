from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Task
from .rules import LOCKED_HINT, evaluate_completion, get_lock_expiration, is_task_locked
from .serializers import TaskSerializer


class TaskViewSet(viewsets.ModelViewSet):
    queryset = Task.objects.all()
    serializer_class = TaskSerializer

    def perform_create(self, serializer):
        now = timezone.now()
        locked_until = get_lock_expiration(now)
        serializer.save(created_at=now, locked_until=locked_until)

    @action(detail=True, methods=['post'])
    def start(self, request, pk=None):
        task = self.get_object()
        if task.is_completed:
            return Response(
                {'hint': 'What is already finished cannot be begun anew.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if is_task_locked(task, timezone.now()):
            return Response(
                {'hint': LOCKED_HINT},
                status=status.HTTP_400_BAD_REQUEST,
            )
        task.is_in_progress = not task.is_in_progress
        task.save(update_fields=['is_in_progress'])
        return Response(self.get_serializer(task).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def complete(self, request, pk=None):
        task = self.get_object()
        now = timezone.now()
        allowed, hint = evaluate_completion(task, now)

        if not allowed:
            return Response(
                {'completed': False, 'hint': hint},
                status=status.HTTP_400_BAD_REQUEST,
            )

        task.is_completed = True
        task.is_in_progress = False
        task.completed_at = now
        task.save(update_fields=['is_completed', 'is_in_progress', 'completed_at'])
        return Response(self.get_serializer(task).data, status=status.HTTP_200_OK)
