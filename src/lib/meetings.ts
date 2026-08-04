import { db } from "@/lib/firebase";
import {
  collection,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import type { Meeting, Participant, GameScore } from "@/types/meeting";

// ─── helpers ────────────────────────────────────────────────────────────────

function randomId(len = 6) {
  return Math.random().toString(36).substring(2, 2 + len).toUpperCase();
}

// ─── localStorage fallback store ────────────────────────────────────────────

function lsGet(key: string) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function lsSet(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

// ─── Meeting CRUD ────────────────────────────────────────────────────────────

export async function createMeeting(
  title: string,
  scheduledAt: number,
  creator: { userId: string; name: string; marmotType: string }
): Promise<string> {
  const id = randomId();
  const now = Date.now();

  const meeting: Meeting = {
    id,
    title,
    scheduledAt,
    createdAt: now,
    createdBy: creator.userId,
  };

  if (db) {
    const meetingRef = doc(db, "meetings", id);
    await setDoc(meetingRef, {
      ...meeting,
      scheduledAt: Timestamp.fromMillis(scheduledAt),
      createdAt: serverTimestamp(),
    });
    const participantRef = doc(db, "meetings", id, "participants", creator.userId);
    await setDoc(participantRef, {
      userId: creator.userId,
      name: creator.name,
      marmotType: creator.marmotType,
      joinedAt: serverTimestamp(),
      arrivedAt: null,
    });
  } else {
    // localStorage fallback
    lsSet(`meeting:${id}`, meeting);
    lsSet(`meeting:${id}:participants`, [
      {
        userId: creator.userId,
        name: creator.name,
        marmotType: creator.marmotType,
        joinedAt: now,
        arrivedAt: undefined,
      },
    ]);
  }

  return id;
}

export async function joinMeeting(
  meetingId: string,
  participant: { userId: string; name: string; marmotType: string }
): Promise<void> {
  const now = Date.now();

  if (db) {
    const participantRef = doc(
      db,
      "meetings",
      meetingId,
      "participants",
      participant.userId
    );
    const snap = await getDoc(participantRef);
    if (!snap.exists()) {
      await setDoc(participantRef, {
        ...participant,
        joinedAt: serverTimestamp(),
        arrivedAt: null,
      });
    }
  } else {
    const participants: Participant[] =
      lsGet(`meeting:${meetingId}:participants`) ?? [];
    if (!participants.find((p) => p.userId === participant.userId)) {
      participants.push({ ...participant, joinedAt: now });
      lsSet(`meeting:${meetingId}:participants`, participants);
    }
  }
}

export async function markArrived(
  meetingId: string,
  userId: string
): Promise<void> {
  const now = Date.now();

  if (db) {
    const ref = doc(db, "meetings", meetingId, "participants", userId);
    await setDoc(ref, { arrivedAt: Timestamp.fromMillis(now) }, { merge: true });
  } else {
    const participants: Participant[] =
      lsGet(`meeting:${meetingId}:participants`) ?? [];
    const updated = participants.map((p) =>
      p.userId === userId ? { ...p, arrivedAt: now } : p
    );
    lsSet(`meeting:${meetingId}:participants`, updated);
  }
}

export async function updateMarmotType(
  meetingId: string,
  userId: string,
  marmotType: string
): Promise<void> {
  if (db) {
    const ref = doc(db, "meetings", meetingId, "participants", userId);
    await setDoc(ref, { marmotType }, { merge: true });
  } else {
    const participants: Participant[] =
      lsGet(`meeting:${meetingId}:participants`) ?? [];
    const updated = participants.map((p) =>
      p.userId === userId ? { ...p, marmotType } : p
    );
    lsSet(`meeting:${meetingId}:participants`, updated);
  }
}

export async function pickRandomParticipant(
  meetingId: string,
  pickedUserId: string
): Promise<void> {
  const now = Date.now();
  if (db) {
    const ref = doc(db, "meetings", meetingId);
    await updateDoc(ref, {
      pickedUserId,
      pickedAt: Timestamp.fromMillis(now),
    });
  } else {
    const meeting = lsGet(`meeting:${meetingId}`);
    if (meeting) {
      lsSet(`meeting:${meetingId}`, { ...meeting, pickedUserId, pickedAt: now });
    }
  }
}

export async function endMeeting(meetingId: string): Promise<void> {
  const now = Date.now();
  if (db) {
    const ref = doc(db, "meetings", meetingId);
    await updateDoc(ref, {
      endedAt: Timestamp.fromMillis(now),
    });
  } else {
    const meeting = lsGet(`meeting:${meetingId}`);
    if (meeting) {
      lsSet(`meeting:${meetingId}`, { ...meeting, endedAt: now });
    }
  }
}

export async function getMeeting(meetingId: string): Promise<Meeting | null> {
  if (db) {
    const snap = await getDoc(doc(db, "meetings", meetingId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: snap.id,
      title: data.title,
      scheduledAt:
        data.scheduledAt instanceof Timestamp
          ? data.scheduledAt.toMillis()
          : data.scheduledAt,
      createdAt:
        data.createdAt instanceof Timestamp
          ? data.createdAt.toMillis()
          : data.createdAt,
      createdBy: data.createdBy,
      pickedUserId: data.pickedUserId ?? undefined,
      pickedAt:
        data.pickedAt instanceof Timestamp
          ? data.pickedAt.toMillis()
          : data.pickedAt ?? undefined,
      endedAt:
        data.endedAt instanceof Timestamp
          ? data.endedAt.toMillis()
          : data.endedAt ?? undefined,
    };
  } else {
    return lsGet(`meeting:${meetingId}`);
  }
}

// ─── Real-time subscription ──────────────────────────────────────────────────

export function subscribeMeeting(
  meetingId: string,
  onMeeting: (m: Meeting | null) => void,
  onParticipants: (p: Participant[]) => void
): () => void {
  if (db) {
    const unsubMeeting = onSnapshot(
      doc(db, "meetings", meetingId),
      (snap) => {
        if (!snap.exists()) {
          onMeeting(null);
          return;
        }
        const data = snap.data();
        onMeeting({
          id: snap.id,
          title: data.title,
          scheduledAt:
            data.scheduledAt instanceof Timestamp
              ? data.scheduledAt.toMillis()
              : data.scheduledAt,
          createdAt:
            data.createdAt instanceof Timestamp
              ? data.createdAt.toMillis()
              : data.createdAt,
          createdBy: data.createdBy,
          pickedUserId: data.pickedUserId ?? undefined,
          pickedAt:
            data.pickedAt?.toMillis
              ? data.pickedAt.toMillis()
              : typeof data.pickedAt === "number" ? data.pickedAt : undefined,
          endedAt:
            data.endedAt?.toMillis
              ? data.endedAt.toMillis()
              : typeof data.endedAt === "number" ? data.endedAt : undefined,
        });
      }
    );

    const unsubParticipants = onSnapshot(
      collection(db, "meetings", meetingId, "participants"),
      (snap) => {
        const participants: Participant[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            userId: d.id,
            name: data.name,
            marmotType: data.marmotType,
            joinedAt:
              data.joinedAt instanceof Timestamp
                ? data.joinedAt.toMillis()
                : data.joinedAt ?? Date.now(),
            arrivedAt:
              data.arrivedAt instanceof Timestamp
                ? data.arrivedAt.toMillis()
                : data.arrivedAt ?? undefined,
          };
        });
        onParticipants(participants);
      }
    );

    return () => {
      unsubMeeting();
      unsubParticipants();
    };
  } else {
    // localStorage: poll every second
    const tick = () => {
      onMeeting(lsGet(`meeting:${meetingId}`));
      onParticipants(lsGet(`meeting:${meetingId}:participants`) ?? []);
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }
}

// ─── Game Scores ─────────────────────────────────────────────────────────────

/** Save or update the player's best score for this meeting */
export async function saveGameScore(
  meetingId: string,
  score: GameScore
): Promise<void> {
  if (db) {
    const ref = doc(db, "meetings", meetingId, "scores", score.userId);
    const snap = await getDoc(ref);
    // Only update if new score is higher
    if (!snap.exists() || (snap.data()?.score ?? 0) < score.score) {
      await setDoc(ref, {
        ...score,
        savedAt: serverTimestamp(),
      });
    }
  } else {
    const key = `meeting:${meetingId}:scores`;
    const scores: GameScore[] = lsGet(key) ?? [];
    const existing = scores.find((s) => s.userId === score.userId);
    if (!existing || existing.score < score.score) {
      const updated = scores.filter((s) => s.userId !== score.userId);
      updated.push({ ...score, savedAt: Date.now() });
      lsSet(key, updated);
    }
  }
}

/** Subscribe to real-time game score updates for a meeting */
export function subscribeGameScores(
  meetingId: string,
  onChange: (scores: GameScore[]) => void
): () => void {
  if (db) {
    return onSnapshot(
      collection(db, "meetings", meetingId, "scores"),
      (snap) => {
        const scores: GameScore[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            userId: d.id,
            name: data.name,
            marmotType: data.marmotType,
            score: data.score,
            savedAt:
              data.savedAt instanceof Timestamp
                ? data.savedAt.toMillis()
                : data.savedAt ?? Date.now(),
          };
        });
        onChange(scores.sort((a, b) => b.score - a.score));
      }
    );
  } else {
    const tick = () => {
      const scores: GameScore[] = lsGet(`meeting:${meetingId}:scores`) ?? [];
      onChange(scores.sort((a, b) => b.score - a.score));
    };
    tick();
    const interval = setInterval(tick, 2000);
    return () => clearInterval(interval);
  }
}
