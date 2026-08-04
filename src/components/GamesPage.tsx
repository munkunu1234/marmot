"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { subscribeMeeting } from "@/lib/meetings";
import type { Participant } from "@/types/meeting";
import MarmotDash from "@/components/MarmotDash";

function getUserId(): string {
  if (typeof window === "undefined") return "";
  let id = localStorage.getItem("marmot_user_id");
  if (!id) {
    id = Math.random().toString(36).slice(2, 10);
    localStorage.setItem("marmot_user_id", id);
  }
  return id;
}

export default function GamesPage({ meetingId }: { meetingId: string }) {
  const router = useRouter();
  const [userId] = useState(getUserId);
  const [me, setMe] = useState<Participant | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return subscribeMeeting(
      meetingId,
      () => {},
      (participants) => {
        const found = participants.find((p) => p.userId === userId);
        setMe(found ?? null);
        setLoading(false);
      }
    );
  }, [meetingId, userId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0118] flex items-center justify-center">
        <div className="text-white/40 text-sm animate-pulse">Ачаалж байна...</div>
      </div>
    );
  }

  if (!me) {
    return (
      <div className="min-h-screen bg-[#0a0118] flex flex-col items-center justify-center gap-4 text-white">
        <p className="text-xl font-bold">Та энэ meeting-д ороогүй байна</p>
        <button
          onClick={() => router.push(`/meeting/${meetingId}`)}
          className="px-6 py-2 bg-violet-600 rounded-xl hover:bg-violet-500 transition-colors"
        >
          Meeting-д нэгдэх
        </button>
      </div>
    );
  }

  return (
    <MarmotDash
      meetingId={meetingId}
      userId={userId}
      name={me.name}
      marmotType={me.marmotType}
    />
  );
}
