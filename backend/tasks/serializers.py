from django.utils import timezone
from rest_framework import serializers

from .models import Task
from .rules import get_task_deadline, is_task_locked


class TaskSerializer(serializers.ModelSerializer):
    is_locked = serializers.SerializerMethodField()
    is_odd_minute = serializers.SerializerMethodField()
    deadline = serializers.SerializerMethodField()
    is_expired = serializers.SerializerMethodField()

    class Meta:
        model = Task
        fields = [
            'id',
            'title',
            'priority',
            'estimated_time',
            'created_at',
            'is_in_progress',
            'is_completed',
            'completed_at',
            'locked_until',
            'is_locked',
            'is_odd_minute',
            'deadline',
            'is_expired',
        ]
        read_only_fields = [
            'id',
            'created_at',
            'is_in_progress',
            'is_completed',
            'completed_at',
            'locked_until',
            'is_locked',
            'is_odd_minute',
            'deadline',
            'is_expired',
        ]

    def validate_title(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError('Title cannot be blank.')
        if len(cleaned) > 120:
            raise serializers.ValidationError('Title must be 120 characters or fewer.')
        return cleaned

    def validate_estimated_time(self, value):
        if value < 1 or value > 1440:
            raise serializers.ValidationError('Estimated time must be between 1 and 1440 minutes.')
        return value

    def validate(self, attrs):
        if self.instance is not None:
            raise serializers.ValidationError(
                'Task attributes cannot be modified after creation; use start or complete actions.'
            )
        return attrs

    def get_is_locked(self, obj):
        return is_task_locked(obj, timezone.now())

    def get_is_odd_minute(self, obj):
        return obj.created_at.minute % 2 == 1

    def get_deadline(self, obj):
        deadline = get_task_deadline(obj)
        return deadline.isoformat() if deadline else None

    def get_is_expired(self, obj):
        if obj.is_completed:
            return False
        deadline = get_task_deadline(obj)
        return bool(deadline and timezone.now() > deadline)
