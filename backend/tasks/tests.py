from datetime import datetime, timedelta, timezone as dt_timezone
from unittest.mock import patch

from django.test import TestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from .models import Task


class SmartTaskBoardRulesTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.list_url = reverse('task-list')

    def complete_url(self, task_id):
        return reverse('task-complete', args=[task_id])

    def test_high_priority_blocked_until_low_completed(self):
        even_time = datetime(2026, 12, 29, 10, 0, 1, tzinfo=dt_timezone.utc)
        with patch('tasks.views.timezone.now', return_value=even_time):
            res_high = self.client.post(
                self.list_url,
                {'title': 'Deploy prod!', 'priority': 'High', 'estimated_time': 15},
                format='json',
            )
            self.assertEqual(res_high.status_code, status.HTTP_201_CREATED)
            high_id = res_high.data['id']

            res_low = self.client.post(
                self.list_url,
                {'title': 'Warm up!!', 'priority': 'Low', 'estimated_time': 5},
                format='json',
            )
            self.assertEqual(res_low.status_code, status.HTTP_201_CREATED)
            low_id = res_low.data['id']

        # Completing High before Low fails with cryptic hint
        with patch('tasks.views.timezone.now', return_value=even_time + timedelta(seconds=10)):
            fail_res = self.client.post(self.complete_url(high_id))
            self.assertEqual(fail_res.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertIn('hint', fail_res.data)
            self.assertNotIn('Low', fail_res.data['hint'])

            # Complete Low first
            ok_low = self.client.post(self.complete_url(low_id))
            self.assertEqual(ok_low.status_code, status.HTTP_200_OK)

            # Now High can be completed
            ok_high = self.client.post(self.complete_url(high_id))
            self.assertEqual(ok_high.status_code, status.HTTP_200_OK)
            self.assertTrue(ok_high.data['is_completed'])

    def test_fourth_task_within_two_minutes_is_locked_for_five_minutes(self):
        base = datetime(2026, 12, 29, 10, 0, 1, tzinfo=dt_timezone.utc)
        for i in range(3):
            with patch('tasks.views.timezone.now', return_value=base + timedelta(seconds=i * 20)):
                res = self.client.post(
                    self.list_url,
                    {'title': f'Task {i}!', 'priority': 'Low', 'estimated_time': 10},
                    format='json',
                )
                self.assertEqual(res.status_code, status.HTTP_201_CREATED)
                self.assertFalse(res.data['is_locked'])

        # 4th task within 2 minutes -> locked for 5 minutes
        t4_time = base + timedelta(seconds=60)
        with patch('tasks.views.timezone.now', return_value=t4_time):
            res4 = self.client.post(
                self.list_url,
                {'title': 'Fourth!!', 'priority': 'Low', 'estimated_time': 10},
                format='json',
            )
            self.assertEqual(res4.status_code, status.HTTP_201_CREATED)
            self.assertTrue(res4.data['is_locked'])
            task4_id = res4.data['id']

        # Trying to complete after 2 minutes fails (still locked)
        with patch('tasks.views.timezone.now', return_value=t4_time + timedelta(minutes=2)):
            fail_res = self.client.post(self.complete_url(task4_id))
            self.assertEqual(fail_res.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertIn('hint', fail_res.data)

        # After 5 minutes it unlocks and completes
        with patch('tasks.views.timezone.now', return_value=t4_time + timedelta(minutes=5, seconds=1)):
            ok_res = self.client.post(self.complete_url(task4_id))
            self.assertEqual(ok_res.status_code, status.HTTP_200_OK)
            self.assertTrue(ok_res.data['is_completed'])

    def test_odd_minute_vs_even_minute_allotted_time(self):
        odd_time = datetime(2026, 12, 29, 10, 1, 1, tzinfo=dt_timezone.utc)
        even_time = datetime(2026, 12, 29, 10, 2, 1, tzinfo=dt_timezone.utc)

        with patch('tasks.views.timezone.now', return_value=odd_time):
            res_odd = self.client.post(
                self.list_url,
                {'title': 'Odd Task', 'priority': 'Medium', 'estimated_time': 5},
                format='json',
            )
            odd_id = res_odd.data['id']

        with patch('tasks.views.timezone.now', return_value=even_time):
            res_even = self.client.post(
                self.list_url,
                {'title': 'EvenTask', 'priority': 'Medium', 'estimated_time': 5},
                format='json',
            )
            even_id = res_even.data['id']

        # 10 minutes later (past 5 min estimated_time): odd fails, even succeeds
        later = even_time + timedelta(minutes=10)
        with patch('tasks.views.timezone.now', return_value=later):
            fail_odd = self.client.post(self.complete_url(odd_id))
            self.assertEqual(fail_odd.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertIn('hint', fail_odd.data)

            ok_even = self.client.post(self.complete_url(even_id))
            self.assertEqual(ok_even.status_code, status.HTTP_200_OK)
            self.assertTrue(ok_even.data['is_completed'])

    def test_hidden_logic_refuses_completion_with_cryptic_hint(self):
        even_time = datetime(2026, 12, 29, 10, 4, 2, tzinfo=dt_timezone.utc)
        with patch('tasks.views.timezone.now', return_value=even_time):
            # Length 5 (odd) title
            res = self.client.post(
                self.list_url,
                {'title': 'Alpha', 'priority': 'Low', 'estimated_time': 10},
                format='json',
            )
            task_id = res.data['id']

        # Completing at even second fails
        with patch('tasks.views.timezone.now', return_value=even_time):
            fail_res = self.client.post(self.complete_url(task_id))
            self.assertEqual(fail_res.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertIn('hint', fail_res.data)

        # Completing at odd second succeeds
        odd_sec = even_time + timedelta(seconds=1)
        with patch('tasks.views.timezone.now', return_value=odd_sec):
            ok_res = self.client.post(self.complete_url(task_id))
            self.assertEqual(ok_res.status_code, status.HTTP_200_OK)
            self.assertTrue(ok_res.data['is_completed'])

    def test_secret_title_requires_high_priority(self):
        even_time = datetime(2026, 12, 29, 10, 6, 1, tzinfo=dt_timezone.utc)
        with patch('tasks.views.timezone.now', return_value=even_time):
            res_low = self.client.post(
                self.list_url,
                {'title': 'Secret plan!', 'priority': 'Low', 'estimated_time': 10},
                format='json',
            )
            low_id = res_low.data['id']

            res_normal_low = self.client.post(
                self.list_url,
                {'title': 'Warm up!!', 'priority': 'Low', 'estimated_time': 5},
                format='json',
            )
            normal_low_id = res_normal_low.data['id']

            res_high = self.client.post(
                self.list_url,
                {'title': 'Secret launch', 'priority': 'High', 'estimated_time': 10},
                format='json',
            )
            high_id = res_high.data['id']

            fail_res = self.client.post(self.complete_url(low_id))
            self.assertEqual(fail_res.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertIn('hint', fail_res.data)
            self.assertNotIn('secret', fail_res.data['hint'].lower())

            # Complete a normal Low task first so High is unlocked
            self.assertEqual(
                self.client.post(self.complete_url(normal_low_id)).status_code,
                status.HTTP_200_OK,
            )

            ok_res = self.client.post(self.complete_url(high_id))
            self.assertEqual(ok_res.status_code, status.HTTP_200_OK)
            self.assertTrue(ok_res.data['is_completed'])

    def test_locked_task_cannot_start_and_odd_deadline_starts_after_unlock(self):
        odd_base = datetime(2026, 12, 29, 10, 1, 1, tzinfo=dt_timezone.utc)
        for i in range(3):
            with patch('tasks.views.timezone.now', return_value=odd_base + timedelta(seconds=i * 10)):
                self.client.post(
                    self.list_url,
                    {'title': f'Burst {i}!', 'priority': 'Low', 'estimated_time': 10},
                    format='json',
                )

        # 4th task created at odd minute with only 2 minutes estimated_time -> locked 5 min
        t4_time = odd_base + timedelta(seconds=35)
        with patch('tasks.views.timezone.now', return_value=t4_time):
            res4 = self.client.post(
                self.list_url,
                {'title': 'LockedOdd!', 'priority': 'Medium', 'estimated_time': 2},
                format='json',
            )
            self.assertTrue(res4.data['is_locked'])
            task4_id = res4.data['id']

            # Starting while locked is blocked
            start_url = reverse('task-start', args=[task4_id])
            start_fail = self.client.post(start_url)
            self.assertEqual(start_fail.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertIn('hint', start_fail.data)

            # 5th task inside the same 2-minute window is also locked
            res5 = self.client.post(
                self.list_url,
                {'title': 'BurstFive!', 'priority': 'Medium', 'estimated_time': 10},
                format='json',
            )
            self.assertTrue(res5.data['is_locked'])

        # 1 minute after unlock (6 min after creation, still within 2m post-unlock) succeeds
        after_unlock = t4_time + timedelta(minutes=6)
        with patch('tasks.views.timezone.now', return_value=after_unlock):
            ok_start = self.client.post(reverse('task-start', args=[task4_id]))
            self.assertEqual(ok_start.status_code, status.HTTP_200_OK)
            ok_complete = self.client.post(self.complete_url(task4_id))
            self.assertEqual(ok_complete.status_code, status.HTTP_200_OK)
            self.assertTrue(ok_complete.data['is_completed'])

    def test_patch_cannot_bypass_rules_and_validation_enforced(self):
        even_time = datetime(2026, 12, 29, 10, 8, 1, tzinfo=dt_timezone.utc)
        with patch('tasks.views.timezone.now', return_value=even_time):
            bad_title = self.client.post(
                self.list_url,
                {'title': '   ', 'priority': 'Low', 'estimated_time': 5},
                format='json',
            )
            self.assertEqual(bad_title.status_code, status.HTTP_400_BAD_REQUEST)

            bad_time = self.client.post(
                self.list_url,
                {'title': 'Valid!', 'priority': 'Low', 'estimated_time': 2000},
                format='json',
            )
            self.assertEqual(bad_time.status_code, status.HTTP_400_BAD_REQUEST)

            res = self.client.post(
                self.list_url,
                {'title': 'Immutable!', 'priority': 'High', 'estimated_time': 10},
                format='json',
            )
            detail_url = reverse('task-detail', args=[res.data['id']])
            patch_res = self.client.patch(detail_url, {'priority': 'Low'}, format='json')
            self.assertEqual(patch_res.status_code, status.HTTP_400_BAD_REQUEST)

            # Duplicate completion check
            low_res = self.client.post(
                self.list_url,
                {'title': 'DoneOnce', 'priority': 'Low', 'estimated_time': 5},
                format='json',
            )
            low_id = low_res.data['id']
            self.assertEqual(self.client.post(self.complete_url(low_id)).status_code, status.HTTP_200_OK)
            dup = self.client.post(self.complete_url(low_id))
            self.assertEqual(dup.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertIn('hint', dup.data)
