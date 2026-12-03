import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { STUDY_ROOMS } from "@/lib/rooms";
import { RoomSession } from "@/components/rooms/room-session";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ roomId: string }> }): Promise<Metadata> {
  const { roomId } = await params;
  const room = STUDY_ROOMS.find((item) => item.id === roomId);
  return { title: room ? `${room.name} · Study Room` : "Study Room" };
}

export default async function StudyRoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  await requireUser("/rooms");
  const { roomId } = await params;
  const room = STUDY_ROOMS.find((item) => item.id === roomId);
  if (!room) notFound();
  return <RoomSession room={room} />;
}
