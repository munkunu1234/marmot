"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { subscribeMeeting } from "@/lib/meetings";
import type { Participant } from "@/types/meeting";
import WhackaMarmot from "@/components/WhackaMarmot";

function getUserId(): string {
  if (typeof window === "undefined") return "";
  let id = localStorage.getItem("marmot_user_id");
  if (!id) {
    id = Math.random().toString(36).slice(2, 10);
    localStorage.setItem("marmot_user_id", id);
  }
  return id;
}

export interface MarmotParticipant {
  name: string;
  marmotType: string;
}

export default function WhackPage({ meetingId }: { meetingId: string }) {
  const router = useRouter();
  const [userId] = useState(getUserId);
  const [me, setMe] = useState<Participant | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return subscribeMeeting(
      meetingId,
      () => {},
      (ps) => {
        const found = ps.find((p) => p.userId === userId);
        setMe(found ?? null);
        setParticipants(ps);
        setLoading(false);
      }
    );
  }, [meetingId, userId]);

  if (loading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ background: "linear-gradient(to bottom, #87ceeb, #7ec850)" }}
      >
        <div className="text-green-900/50 text-sm animate-pulse font-semibold">
          Ачаалж байна...
        </div>
      </div>
    );
  }

  if (!me) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center gap-4"
        style={{ background: "linear-gradient(to bottom, #87ceeb, #7ec850)" }}
      >
        <p className="text-xl font-bold text-green-900">Та энэ meeting-д ороогүй байна</p>
        <button
          onClick={() => router.push(`/meeting/${meetingId}`)}
          className="px-6 py-2 bg-amber-600 text-white rounded-xl hover:bg-amber-500 transition-colors font-bold"
        >
          Meeting-д нэгдэх
        </button>
      </div>
    );
  }

  // ALL participants (including self) as the marmot pool — only meeting members
  const allParticipants: MarmotParticipant[] = participants.map((p) => ({
    name: p.name,
    marmotType: p.marmotType,
  }));

  return (
    <WhackaMarmot
      meetingId={meetingId}
      userId={userId}
      name={me.name}
      marmotType={me.marmotType}
      allParticipants={allParticipants}
    />
  );
}
