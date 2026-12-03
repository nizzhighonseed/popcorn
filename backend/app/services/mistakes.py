from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.labels import TOPIC_LABELS
from app.models import MistakePattern, TopicCategory

MAX_CATEGORIES_PER_SUBMISSION = 4


def record_mistakes(
    db: Session,
    user_id: str,
    analysis: dict,
    verdict: str,
    problem_topic: str | None = None,
) -> None:
    categories: set[str] = set()
    for issue in analysis.get("issues", []):
        if issue.get("severity") == "suggestion":
            continue
        categories.add(str(issue.get("category")))
        if len(categories) >= MAX_CATEGORIES_PER_SUBMISSION:
            break

    if not categories and verdict != "ACCEPTED" and problem_topic:
        categories.add(problem_topic)

    if not categories:
        return

    now = datetime.now(timezone.utc)
    for category in categories:
        try:
            category_enum = TopicCategory(category)
        except ValueError:
            continue
        pattern = db.scalar(
            select(MistakePattern).where(
                MistakePattern.user_id == user_id, MistakePattern.key == category
            )
        )
        if pattern:
            pattern.count += 1
            pattern.last_seen_at = now
            pattern.label = TOPIC_LABELS.get(category, category)
            pattern.resolved_at = None
        else:
            db.add(
                MistakePattern(
                    user_id=user_id,
                    key=category,
                    category=category_enum,
                    label=TOPIC_LABELS.get(category, category),
                    count=1,
                    last_seen_at=now,
                )
            )


def get_weak_topics(db: Session, user_id: str, take: int = 6) -> list[MistakePattern]:
    return list(
        db.scalars(
            select(MistakePattern)
            .where(MistakePattern.user_id == user_id, MistakePattern.count >= 2)
            .order_by(MistakePattern.count.desc(), MistakePattern.last_seen_at.desc())
            .limit(take)
        )
    )


def resolve_mistake(db: Session, user_id: str, key: str) -> None:
    pattern = db.scalar(
        select(MistakePattern).where(
            MistakePattern.user_id == user_id, MistakePattern.key == key
        )
    )
    if pattern:
        pattern.resolved_at = datetime.now(timezone.utc)
