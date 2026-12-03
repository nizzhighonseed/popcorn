from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.labels import DIFFICULTY_RANK
from app.models import (
    Problem,
    Recommendation,
    RecommendationStatus,
    RecommendationType,
    Resource,
    Submission,
    Topic,
    JobStatus,
)
from app.services.mistakes import get_weak_topics

RECENT_WINDOW = timedelta(days=14)


def refresh_recommendations(db: Session, user_id: str) -> int:
    patterns = get_weak_topics(db, user_id, 5)
    if not patterns:
        return 0

    since = datetime.now(timezone.utc) - RECENT_WINDOW

    existing = list(
        db.scalars(
            select(Recommendation).where(
                Recommendation.user_id == user_id,
                Recommendation.created_at >= since,
            )
        )
    )
    solved_ids = list(
        db.scalars(
            select(Submission.problem_id)
            .where(
                Submission.user_id == user_id,
                Submission.status == JobStatus.ACCEPTED,
                Submission.problem_id.is_not(None),
            )
            .distinct()
        )
    )
    solved = {problem_id for problem_id in solved_ids if problem_id}

    seen = {
        f"{row.type.value}:{row.topic_id or ''}:{row.resource_id or ''}:{row.problem_id or ''}"
        for row in existing
    }
    created = 0

    for pattern in patterns:
        topic = db.scalar(select(Topic).where(Topic.category == pattern.category))
        if not topic:
            continue

        label = pattern.label.lower()
        topic_key = f"TOPIC:{topic.id}::"
        if topic_key not in seen:
            db.add(
                Recommendation(
                    user_id=user_id,
                    type=RecommendationType.TOPIC,
                    title=f"Review the core ideas of {pattern.label}",
                    reason=(
                        f"You have run into {label} issues {pattern.count} times. "
                        "A short focused review will help you stop repeating them."
                    ),
                    topic_id=topic.id,
                    priority=pattern.count,
                )
            )
            seen.add(topic_key)
            created += 1

        resources = list(
            db.scalars(
                select(Resource)
                .where(Resource.topic_id == topic.id)
                .order_by(Resource.created_at.asc())
                .limit(2)
            )
        )
        for resource in resources:
            key = f"RESOURCE::{resource.id}:"
            if key in seen:
                continue
            db.add(
                Recommendation(
                    user_id=user_id,
                    type=RecommendationType.RESOURCE,
                    title=resource.title,
                    reason=(
                        f"Chosen because you have had repeated {label} mistakes and "
                        f"this {resource.type.value.lower()} targets that skill."
                    ),
                    topic_id=topic.id,
                    resource_id=resource.id,
                    priority=pattern.count,
                )
            )
            seen.add(key)
            created += 1

        candidates = list(
            db.scalars(
                select(Problem)
                .where(
                    Problem.topic_id == topic.id,
                    Problem.is_published.is_(True),
                    Problem.id.not_in(solved) if solved else True,
                )
                .order_by(Problem.created_at.asc())
            )
        )
        candidates.sort(key=lambda problem: DIFFICULTY_RANK.get(problem.difficulty.value, 0))
        for problem in candidates[:2]:
            key = f"PROBLEM:::{problem.id}"
            if key in seen:
                continue
            db.add(
                Recommendation(
                    user_id=user_id,
                    type=RecommendationType.PROBLEM,
                    title=problem.title,
                    reason=f"Targeted practice for {label} at a comfortable difficulty.",
                    topic_id=topic.id,
                    problem_id=problem.id,
                    priority=pattern.count,
                )
            )
            seen.add(key)
            created += 1

    return created


def _with_relations(stmt):
    return stmt.options(
        selectinload(Recommendation.resource),
        selectinload(Recommendation.problem),
        selectinload(Recommendation.topic),
    )


def get_recommendations(db: Session, user_id: str) -> dict[str, list[Recommendation]]:
    suggested = list(
        db.scalars(
            _with_relations(
                select(Recommendation)
                .where(
                    Recommendation.user_id == user_id,
                    Recommendation.status == RecommendationStatus.SUGGESTED,
                )
                .order_by(Recommendation.priority.desc(), Recommendation.created_at.desc())
            )
        )
    )
    completed = list(
        db.scalars(
            select(Recommendation)
            .where(
                Recommendation.user_id == user_id,
                Recommendation.status == RecommendationStatus.COMPLETED,
            )
            .order_by(Recommendation.updated_at.desc())
            .limit(20)
        )
    )
    dismissed = list(
        db.scalars(
            select(Recommendation)
            .where(
                Recommendation.user_id == user_id,
                Recommendation.status == RecommendationStatus.DISMISSED,
            )
            .order_by(Recommendation.updated_at.desc())
            .limit(20)
        )
    )
    return {"suggested": suggested, "completed": completed, "dismissed": dismissed}


def set_recommendation_status(
    db: Session, user_id: str, recommendation_id: str, status: RecommendationStatus
) -> Recommendation | None:
    recommendation = db.scalar(
        select(Recommendation).where(
            Recommendation.id == recommendation_id,
            Recommendation.user_id == user_id,
        )
    )
    if not recommendation:
        return None
    recommendation.status = status
    return recommendation
