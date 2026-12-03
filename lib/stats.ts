import { serverFetch, serverGet } from "@/lib/server-api";

export interface ActivityPoint {
  date: string;
  submissions: number;
  accepted: number;
}

export interface RecentSubmission {
  id: string;
  status: string;
  language: string;
  createdAt: string;
  problemTitle: string | null;
  problemSlug: string | null;
}

export interface TopicPerformance {
  topic: string;
  attempts: number;
  solved: number;
  accuracy: number;
}

export interface StudentStats {
  totalSubmissions: number;
  acceptedSubmissions: number;
  solvedCount: number;
  attemptedCount: number;
  accuracy: number;
  languageUsage: { language: string; count: number }[];
  difficultySolved: Record<string, number>;
  recentSubmissions: RecentSubmission[];
  activity: ActivityPoint[];
  streak: number;
  topicPerformance: TopicPerformance[];
  weakTopics: { label: string; category: string; count: number }[];
  suggestedRecommendations: number;
}

export async function getStudentStats(_userId?: string): Promise<StudentStats> {
  return serverFetch<StudentStats>("/stats/student");
}

export interface WeakTopicDetail {
  id: string;
  key: string;
  label: string;
  category: string;
  count: number;
  lastSeenAt: string;
  resolvedAt: string | null;
}

export async function getWeakTopics(take = 6): Promise<WeakTopicDetail[]> {
  return serverGet<WeakTopicDetail[]>("/stats/weak-topics", { take });
}

export interface AdminStats {
  totalStudents: number;
  totalProblems: number;
  totalSubmissions: number;
  acceptedSubmissions: number;
  classAccuracy: number;
  activeUsersLast7Days: number;
  activity: ActivityPoint[];
  difficultyBreakdown: {
    difficulty: string;
    submissions: number;
    accepted: number;
  }[];
  topWeakTopics: { category: string; label: string; total: number }[];
  problemEngagement: {
    title: string;
    slug: string;
    submissions: number;
    accepted: number;
  }[];
}

export async function getAdminStats(): Promise<AdminStats> {
  return serverFetch<AdminStats>("/stats/admin");
}
