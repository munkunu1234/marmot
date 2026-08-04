export interface Participant {
  userId: string;
  name: string;
  marmotType: string;
  joinedAt: number; // epoch ms
  arrivedAt?: number; // epoch ms — set when they click "Би ирлээ!"
}

export interface Meeting {
  id: string;
  title: string;
  scheduledAt: number; // epoch ms
  createdAt: number;
  createdBy: string;
  pickedUserId?: string; // random picker — last picked participant userId
  pickedAt?: number;    // epoch ms — when the pick happened
  endedAt?: number;     // epoch ms — when the meeting was ended
}

export interface GameScore {
  userId: string;
  name: string;
  marmotType: string;
  score: number;
  savedAt: number; // epoch ms
}

export type ParticipantStatus = "waiting" | "on-time" | "late" | "arrived";

export function getParticipantStatus(
  participant: Participant,
  scheduledAt: number,
  now: number
): ParticipantStatus {
  if (participant.arrivedAt) {
    return participant.arrivedAt <= scheduledAt ? "on-time" : "late";
  }
  if (now < scheduledAt) return "waiting";
  return "late";
}

/** Returns penalty in MNT. 1 min late = 1000 MNT. */
export function calcPenalty(
  participant: Participant,
  scheduledAt: number,
  now: number,
  endedAt?: number
): number {
  // If meeting ended, the time stops at endedAt for those who haven't arrived
  const effectiveNow = endedAt ? Math.min(now, endedAt) : now;
  const arrivedAt = participant.arrivedAt ?? effectiveNow;
  if (arrivedAt <= scheduledAt) return 0;
  const lateMs = arrivedAt - scheduledAt;
  const lateMinutes = lateMs / 60_000;
  return Math.floor(lateMinutes * 1000);
}
