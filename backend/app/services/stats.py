from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models import (
    Difficulty,
    MistakePattern,
    Problem,
    Recommendation,
    RecommendationStatus,
    Role,
    Submission,
    SubmissionKind,
    Topic,
    User,
    JobStatus,
)


def _day_key(value: datetime | date) -> str:
    if isinstance(value, datetime):
        value = value.date()
    return value.isoformat()


def _compute_streak(days: set[str]) -> int:
    if not days:
        return 0
    today = date.today()
    cursor = today
    if _day_key(cursor) not in days:
        cursor = cursor - timedelta(days=1)
        if _day_key(cursor) not in days:
            return 0
    streak = 0
    while _day_key(cursor) in days:
        streak += 1
        cursor = cursor - timedelta(days=1)
    return streak


def _last_n_days(count: int = 14) -> list[str]:
    today = date.today()
    return [_day_key(today - timedelta(days=offset)) for offset in range(count - 1, -1, -1)]


def get_student_stats(db: Session, user_id: str) -> dict:
    submissions = list(
        db.scalars(
            select(Submission)
            .where(
                Submission.user_id == user_id,
                Submission.kind == SubmissionKind.SUBMIT,
            )
            .options(
                joinedload(Submission.problem).joinedload(Problem.topic)
            )
            .order_by(Submission.created_at.asc())
        )
    )

    total_submissions = len(submissions)
    accepted_submissions = sum(
        1 for submission in submissions if submission.status == JobStatus.ACCEPTED
    )

    solved_ids: set[str] = set()
    attempted_ids: set[str] = set()
    language_counts: dict[str, int] = {}
    difficulty_solved = {"EASY": 0, "MEDIUM": 0, "HARD": 0}
    topic_map: dict[str, dict] = {}

    for submission in submissions:
        language = (
            submission.language.value
            if hasattr(submission.language, "value")
            else str(submission.language)
        )
        language_counts[language] = language_counts.get(language, 0) + 1

        problem = submission.problem
        if not problem:
            continue
        attempted_ids.add(submission.problem_id)
        topic_name = problem.topic.name if problem.topic else "General"
        entry = topic_map.setdefault(
            topic_name, {"attempts": 0, "solved_problems": set()}
        )
        entry["attempts"] += 1

        if submission.status == JobStatus.ACCEPTED:
            if submission.problem_id not in solved_ids:
                difficulty = (
                    problem.difficulty.value
                    if hasattr(problem.difficulty, "value")
                    else str(problem.difficulty)
                )
                difficulty_solved[difficulty] += 1
            solved_ids.add(submission.problem_id)
            entry["solved_problems"].add(submission.problem_id)

    days = _last_n_days(14)
    activity_map = {
        key: {"date": key, "submissions": 0, "accepted": 0} for key in days
    }
    active_days: set[str] = set()

    for submission in submissions:
        created = submission.created_at
        key = _day_key(created)
        active_days.add(key)
        point = activity_map.get(key)
        if point:
            point["submissions"] += 1
            if submission.status == JobStatus.ACCEPTED:
                point["accepted"] += 1

    topic_performance = [
        {
            "topic": topic,
            "attempts": value["attempts"],
            "solved": len(value["solved_problems"]),
            "accuracy": (
                round((len(value["solved_problems"]) / value["attempts"]) * 100)
                if value["attempts"]
                else 0
            ),
        }
        for topic, value in topic_map.items()
    ]
    topic_performance.sort(key=lambda item: item["attempts"], reverse=True)

    weak_patterns = list(
        db.scalars(
            select(MistakePattern)
            .where(MistakePattern.user_id == user_id, MistakePattern.count >= 2)
            .order_by(MistakePattern.count.desc(), MistakePattern.last_seen_at.desc())
            .limit(5)
        )
    )
    suggested_count = db.scalar(
        select(func.count())
        .select_from(Recommendation)
        .where(
            Recommendation.user_id == user_id,
            Recommendation.status == RecommendationStatus.SUGGESTED,
        )
    ) or 0

    return {
        "total_submissions": total_submissions,
        "accepted_submissions": accepted_submissions,
        "solved_count": len(solved_ids),
        "attempted_count": len(attempted_ids),
        "accuracy": (
            round((accepted_submissions / total_submissions) * 100)
            if total_submissions
            else 0
        ),
        "language_usage": [
            {"language": language, "count": count}
            for language, count in sorted(
                language_counts.items(), key=lambda item: item[1], reverse=True
            )
        ],
        "difficulty_solved": difficulty_solved,
        "recent_submissions": [
            {
                "id": submission.id,
                "status": submission.status,
                "language": submission.language,
                "created_at": submission.created_at,
                "problem_title": submission.problem.title if submission.problem else None,
                "problem_slug": submission.problem.slug if submission.problem else None,
            }
            for submission in list(reversed(submissions[-8:]))
        ],
        "activity": [activity_map[key] for key in days],
        "streak": _compute_streak(active_days),
        "topic_performance": topic_performance[:6],
        "weak_topics": [
            {"label": pattern.label, "category": pattern.category, "count": pattern.count}
            for pattern in weak_patterns
        ],
        "suggested_recommendations": int(suggested_count),
    }


def get_admin_stats(db: Session) -> dict:
    since = datetime.now(timezone.utc) - timedelta(days=7)
    since_14 = datetime.now(timezone.utc) - timedelta(days=14)

    total_students = db.scalar(
        select(func.count()).select_from(User).where(User.role == Role.STUDENT)
    ) or 0
    total_problems = db.scalar(select(func.count()).select_from(Problem)) or 0
    total_submissions = db.scalar(
        select(func.count())
        .select_from(Submission)
        .where(Submission.kind == SubmissionKind.SUBMIT)
    ) or 0
    accepted_submissions = db.scalar(
        select(func.count())
        .select_from(Submission)
        .where(
            Submission.kind == SubmissionKind.SUBMIT,
            Submission.status == JobStatus.ACCEPTED,
        )
    ) or 0

    active_user_ids = set(
        db.scalars(
            select(Submission.user_id)
            .where(
                Submission.created_at >= since,
                Submission.kind == SubmissionKind.SUBMIT,
            )
            .distinct()
        )
    )

    recent_submissions = list(
        db.scalars(
            select(Submission).where(
                Submission.kind == SubmissionKind.SUBMIT,
                Submission.created_at >= since_14,
            )
        )
    )

    days = _last_n_days(14)
    activity_map = {
        key: {"date": key, "submissions": 0, "accepted": 0} for key in days
    }
    for submission in recent_submissions:
        point = activity_map.get(_day_key(submission.created_at))
        if point:
            point["submissions"] += 1
            if submission.status == JobStatus.ACCEPTED:
                point["accepted"] += 1

    all_submissions = list(
        db.execute(
            select(Submission.status, Problem.difficulty)
            .outerjoin(Problem, Submission.problem_id == Problem.id)
            .where(Submission.kind == SubmissionKind.SUBMIT)
        )
    )
    difficulty_map: dict[str, dict[str, int]] = {}
    for status, difficulty in all_submissions:
        difficulty_key = (
            difficulty.value
            if difficulty is not None and hasattr(difficulty, "value")
            else "EASY"
        )
        entry = difficulty_map.setdefault(difficulty_key, {"submissions": 0, "accepted": 0})
        entry["submissions"] += 1
        if status == JobStatus.ACCEPTED:
            entry["accepted"] += 1

    weak_grouped = list(
        db.execute(
            select(MistakePattern.category, func.sum(MistakePattern.count)).group_by(
                MistakePattern.category
            )
        )
    )
    labels = {
        category: label
        for category, label in db.execute(
            select(MistakePattern.category, MistakePattern.label).distinct()
        )
    }

    problems = list(
        db.execute(
            select(
                Problem.id,
                Problem.title,
                Problem.slug,
                func.count(Submission.id).label("submission_count"),
            )
            .outerjoin(Submission, Submission.problem_id == Problem.id)
            .group_by(Problem.id, Problem.title, Problem.slug)
            .limit(50)
        )
    )
    accepted_by_problem = {
        problem_id: count
        for problem_id, count in db.execute(
            select(Submission.problem_id, func.count())
            .where(
                Submission.status == JobStatus.ACCEPTED,
                Submission.kind == SubmissionKind.SUBMIT,
                Submission.problem_id.is_not(None),
            )
            .group_by(Submission.problem_id)
        )
    }

    problem_engagement = [
        {
            "title": title,
            "slug": slug,
            "submissions": int(submission_count or 0),
            "accepted": int(accepted_by_problem.get(problem_id, 0)),
        }
        for problem_id, title, slug, submission_count in problems
    ]
    problem_engagement.sort(key=lambda item: item["submissions"], reverse=True)

    return {
        "total_students": int(total_students),
        "total_problems": int(total_problems),
        "total_submissions": int(total_submissions),
        "accepted_submissions": int(accepted_submissions),
        "class_accuracy": (
            round((accepted_submissions / total_submissions) * 100)
            if total_submissions
            else 0
        ),
        "active_users_last_7_days": len(active_user_ids),
        "activity": [activity_map[key] for key in days],
        "difficulty_breakdown": [
            {
                "difficulty": difficulty,
                **difficulty_map.get(difficulty, {"submissions": 0, "accepted": 0}),
            }
            for difficulty in ("EASY", "MEDIUM", "HARD")
        ],
        "top_weak_topics": [
            {
                "category": category,
                "label": labels.get(category, getattr(category, "value", category)),
                "total": int(total or 0),
            }
            for category, total in sorted(
                weak_grouped, key=lambda item: item[1] or 0, reverse=True
            )
        ][:6],
        "problem_engagement": problem_engagement[:6],
    }
