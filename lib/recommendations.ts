import { serverFetch } from "@/lib/server-api";

export type RecommendationType = "TOPIC" | "RESOURCE" | "PROBLEM";
export type RecommendationStatus = "SUGGESTED" | "COMPLETED" | "DISMISSED";

export interface Recommendation {
  id: string;
  type: RecommendationType;
  status: RecommendationStatus;
  title: string;
  reason: string;
  priority: number;
  topicId: string | null;
  resourceId: string | null;
  problemId: string | null;
  createdAt: string;
  updatedAt: string;
  resource?: { url: string; type: string } | null;
  problem?: { slug: string; difficulty: string } | null;
  topic?: { slug: string; category: string } | null;
}

export interface RecommendationGroups {
  suggested: Recommendation[];
  completed: Recommendation[];
  dismissed: Recommendation[];
}

export async function refreshRecommendations(_userId?: string): Promise<number> {
  const result = await serverFetch<{ created: number }>("/recommendations", {
    method: "POST",
  });
  return result.created;
}

export async function getRecommendations(
  _userId?: string
): Promise<RecommendationGroups> {
  return serverFetch<RecommendationGroups>("/recommendations");
}

export async function setRecommendationStatus(
  _userId: string,
  id: string,
  status: RecommendationStatus
): Promise<Recommendation | null> {
  try {
    return await serverFetch<Recommendation>(`/recommendations/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status }),
    });
  } catch {
    return null;
  }
}
