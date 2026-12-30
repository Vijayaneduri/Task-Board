from datetime import timedelta

from .models import Task

LOCKED_HINT = "Time's seal has not yet thawed; patience unlocks the gate."


def get_lock_expiration(now):
    """Rule 2: If 3 tasks are added within 2 minutes, the 4th+ task becomes Locked for 5 minutes."""
    window_start = now - timedelta(minutes=2)
    recent_count = Task.objects.filter(created_at__gte=window_start, created_at__lte=now).count()
    if recent_count >= 3:
        return now + timedelta(minutes=5)
    return None


def get_task_deadline(task: Task):
    """Rule 3: Odd-minute tasks expire after estimated_time (starting after any lock ends)."""
    if task.created_at.minute % 2 == 0:
        return None
    start_at = task.locked_until if task.locked_until else task.created_at
    return start_at + timedelta(minutes=task.estimated_time)


def is_task_locked(task: Task, now):
    return bool(task.locked_until and now < task.locked_until)


def evaluate_completion(task: Task, now):
    """Evaluate all task completion rules and return (allowed, cryptic_hint)."""
    if task.is_completed:
        return False, 'What is already finished cannot be finished twice.'

    # Rule 2: Locked task check
    if is_task_locked(task, now):
        return False, LOCKED_HINT

    # Rule 1: High priority requires at least one completed Low priority task
    if task.priority == Task.PRIORITY_HIGH:
        has_completed_low = Task.objects.filter(
            priority=Task.PRIORITY_LOW,
            is_completed=True,
        ).exists()
        if not has_completed_low:
            return False, 'The summit cannot be reached before the valley is walked.'

    # Rule 3: Odd-minute tasks must be completed within their allotted estimated_time
    deadline = get_task_deadline(task)
    if deadline and now > deadline:
        return False, "The odd hour's sands have already slipped through the glass."

    # Rule 4: Hidden logic
    if len(task.title.strip()) % 2 == 1 and now.second % 2 == 0:
        return False, 'Odd words only find peace when the clock ticks odd.'

    if 'secret' in task.title.lower() and task.priority != Task.PRIORITY_HIGH:
        return False, 'Whispers of the hidden kind demand the highest crown.'

    return True, None
