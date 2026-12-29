from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers

from .models import Task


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

    def get_is_locked(self, obj):
        return bool(obj.locked_until and timezone.now() < obj.locked_until)

    def get_is_odd_minute(self, obj):
        return obj.created_at.minute % 2 == 1

    def get_deadline(self, obj):
        if obj.created_at.minute % 2 == 1:
            return (obj.created_at + timedelta(minutes=obj.estimated_time)).isoformat()
        return None

    def get_is_expired(self, obj):
        if obj.is_completed or obj.created_at.minute % 2 == 0:
            return False
        deadline = obj.created_at + timedelta(minutes=obj.estimated_time)
        return timezone.now() > deadline
