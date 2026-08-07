"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { MARMOT_TYPES } from "@/lib/marmots";
import { subscribeMeeting, joinMeeting, markArrived, endMeeting } from "@/lib/meetings";
import { calcPenalty, getParticipantStatus, type Meeting, type Participant } from "@/types/meeting";
import ParticipantCard from "@/components/ParticipantCard";
import PenaltyBoard from "@/components/PenaltyBoard";
import ChangeMarmotModal from "@/components/ChangeMarmotModal";

// ─── helpers ─────────────────────────────────────────────────────────────────

function generateUserId() {
  return "u_" + Math.random().toString(36).substring(2, 10);
}

function getUserId(): string {
  let id = localStorage.getItem("marmot_user_id");
  if (!id) { id = generateUserId(); localStorage.setItem("marmot_user_id", id); }
  return id;
}

function formatCountdown(ms: number) {
  if (ms <= 0) return null;
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}ц ${m}м ${s}с`;
  if (m > 0) return `${m}м ${s}с`;
  return `${s}с`;
}

// ─── JoinModal ───────────────────────────────────────────────────────────────

function JoinModal({ meetingId, onJoined }: { meetingId: string; onJoined: () => void }) {
  const [selectedMarmot, setSelectedMarmot] = useState<string>(MARMOT_TYPES[0].id);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Sync saved profile after mount (avoids SSR hydration mismatch)
  useEffect(() => {
    const savedMarmot = localStorage.getItem("marmot_user_type");
    const savedName = localStorage.getItem("marmot_user_name");
    if (savedMarmot) setSelectedMarmot(savedMarmot);
    if (savedName) setName(savedName);
  }, []);

  const handleJoin = async () => {
    if (!name.trim()) { setError("Нэрээ оруулна уу"); return; }
    setLoading(true);
    try {
      const userId = getUserId();
      localStorage.setItem("marmot_user_name", name.trim());
      localStorage.setItem("marmot_user_type", selectedMarmot);
      await joinMeeting(meetingId, { userId, name: name.trim(), marmotType: selectedMarmot });
      onJoined();
    } catch (e) {
      console.error(e);
      setError("Нэгдэхэд алдаа гарлаа");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl shadow-2xl p-7 w-full max-w-lg">
        <h2 className="text-2xl font-extrabold text-amber-900 mb-1 text-center">Уулзалтад нэгдэх</h2>
        <p className="text-center text-slate-500 text-sm mb-5">Дүр болон нэрээ сонгоно уу</p>

        <div className="grid grid-cols-5 sm:grid-cols-6 gap-2 mb-5 max-h-52 overflow-y-auto pr-1">
          {MARMOT_TYPES.map((m) => (
            <button key={m.id} onClick={() => setSelectedMarmot(m.id)}
              className={`flex flex-col items-center gap-1 p-2 rounded-xl transition-all ${selectedMarmot === m.id ? "bg-amber-100 ring-2 ring-amber-400 scale-105 shadow" : "hover:bg-slate-50"}`}>
              <div className="relative w-10 h-10">
                <Image src={m.image} alt={m.label} fill className="object-contain" unoptimized />
              </div>
              <span className="text-[9px] text-slate-600 font-medium text-center leading-tight">{m.label}</span>
            </button>
          ))}
        </div>

        <input type="text" value={name} onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleJoin()}
          placeholder="Таны нэр" maxLength={20}
          className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-400 text-slate-800 font-semibold mb-4"
        />

        {error && <p className="text-red-500 text-sm mb-3">{error}</p>}

        <button onClick={handleJoin} disabled={loading}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 text-white font-extrabold shadow-md hover:shadow-lg hover:scale-[1.02] transition-all disabled:opacity-60 disabled:scale-100">
          {loading ? "Нэгдэж байна..." : "🐾 Нэгдэх"}
        </button>
      </div>
    </div>
  );
}

// ─── Main MeetingRoom ─────────────────────────────────────────────────────────

export default function MeetingRoom({ meetingId }: { meetingId: string }) {
  const router = useRouter();
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [now, setNow] = useState(Date.now());
  const [userId] = useState(() => typeof window !== "undefined" ? getUserId() : "");
  const [showJoin, setShowJoin] = useState(false);
  const [showChangeMarmot, setShowChangeMarmot] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);

  // Real-time subscription
  useEffect(() => {
    const unsub = subscribeMeeting(
      meetingId,
      (m) => { if (m === null) setNotFound(true); else setMeeting(m); },
      setParticipants
    );
    return unsub;
  }, [meetingId]);

  // Check if current user is already a participant, if not show join modal
  useEffect(() => {
    if (!userId || participants.length === 0) return;
    const isIn = participants.some((p) => p.userId === userId);
    setShowJoin(!isIn);
  }, [participants, userId]);

  // Show join modal if no participants yet (fresh load)
  useEffect(() => {
    if (!meeting) return;
    const isIn = participants.some((p) => p.userId === userId);
    if (!isIn) setShowJoin(true);
  }, [meeting]); // eslint-disable-line

  // Tick every second for live countdown & penalty
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const me = participants.find((p) => p.userId === userId);
  const scheduledAt = meeting?.scheduledAt ?? 0;
  const timeUntil = scheduledAt - now;
  const isStarted = now >= scheduledAt;
  const isEnded = !!meeting?.endedAt;

  const handleArrived = useCallback(async () => {
    if (!me || me.arrivedAt) return;
    await markArrived(meetingId, userId);
  }, [me, meetingId, userId]);

  const handleEndMeeting = async () => {
    if (!confirm("Та уулзалтыг дуусгахдаа итгэлтэй байна уу? (Ирээгүй хүмүүсийн торгуулийн тоолуур зогсоно)")) return;
    await endMeeting(meetingId);
  };

  const copyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (notFound) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-2xl font-bold text-slate-700">Уулзалт олдсонгүй 😢</p>
        <button onClick={() => router.push("/")} className="px-6 py-2 rounded-xl bg-amber-400 text-white font-bold">Нүүр хуудас</button>
      </div>
    );
  }

  if (!meeting) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-amber-200 border-t-amber-500" />
      </div>
    );
  }

  const meStatus = me ? getParticipantStatus(me, scheduledAt, now) : null;
  const myPenalty = me ? calcPenalty(me, scheduledAt, now, meeting.endedAt) : 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-amber-50 to-yellow-50">
      {/* Join modal for newcomers */}
      {showJoin && (
        <JoinModal meetingId={meetingId} onJoined={() => setShowJoin(false)} />
      )}

      <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">

        {/* ── Header ── */}
        <div className="text-center space-y-1">
          <p className="text-xs font-mono text-amber-500 uppercase tracking-widest">Уулзалт #{meetingId}</p>
          <h1 className="text-3xl md:text-4xl font-extrabold text-amber-900">{meeting.title}</h1>
          <p className="text-slate-500 text-sm">
            {new Date(scheduledAt).toLocaleString("mn-MN", {
              month: "long", day: "numeric",
              hour: "2-digit", minute: "2-digit"
            })}
          </p>
        </div>

        {/* ── Status banner ── */}
        {isEnded ? (
          /* Meeting ended */
          <div className="bg-slate-800 rounded-2xl shadow-lg p-5 text-center relative overflow-hidden">
            <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]" />
            <p className="text-slate-400 text-sm mb-1 relative z-10">Уулзалт дууссан</p>
            <p className="text-3xl font-extrabold text-white tracking-tight relative z-10">
              Торгууль царцсан 🛑
            </p>
            <p className="text-slate-500 text-xs mt-2 relative z-10">Эцсийн торгуулийн дүн гарлаа</p>
          </div>
        ) : !isStarted ? (
          /* Countdown */
          <div className="bg-white/80 backdrop-blur rounded-2xl shadow p-5 text-center border border-amber-100 relative">
            <p className="text-slate-500 text-sm mb-1">Уулзалт эхлэхэд</p>
            <p className="text-5xl font-extrabold text-amber-500 tabular-nums tracking-tight">
              {formatCountdown(timeUntil)}
            </p>
            <p className="text-xs text-slate-400 mt-2">1 минут хоцролт = 1,000₮ торгууль</p>
          </div>
        ) : (
          /* Meeting started */
          <div className="bg-gradient-to-r from-red-500 to-orange-500 rounded-2xl shadow-lg p-5 text-center relative">
            <p className="text-white/80 text-sm mb-1">Уулзалт эхэлснээс</p>
            <p className="text-5xl font-extrabold text-white tabular-nums tracking-tight">
              {formatCountdown(now - scheduledAt)}
            </p>
            <p className="text-white/70 text-xs mt-2 mb-4">🚨 Торгуулийн тоолуур ажиллаж байна</p>
            <button
              onClick={handleEndMeeting}
              className="px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-xl text-sm font-bold transition-colors"
            >
              🛑 Уулзалтыг дуусгах
            </button>
          </div>
        )}

        {/* ── My status bar ── */}
        {me && (
          <div className={`rounded-2xl p-4 flex items-center gap-4 shadow-sm border ${
            meStatus === "on-time" || (meStatus === "arrived" && me.arrivedAt && me.arrivedAt <= scheduledAt)
              ? "bg-emerald-50 border-emerald-200"
              : myPenalty > 0
              ? "bg-red-50 border-red-200"
              : "bg-white/80 border-amber-100"
          }`}>
            <div className="relative w-14 h-14 flex-shrink-0">
              <Image src={MARMOT_TYPES.find(m => m.id === me.marmotType)!.image} alt={me.name} fill className="object-contain" unoptimized />
            </div>
            <div className="flex-1">
              <p className="font-extrabold text-slate-800">{me.name} <span className="text-amber-500 text-sm">(Та)</span></p>
              {myPenalty > 0
                ? <p className="text-red-500 font-bold">Торгууль: {myPenalty.toLocaleString()}₮</p>
                : <p className="text-emerald-600 font-semibold text-sm">Торгуульгүй 🎉</p>
              }
            </div>
            {/* Change marmot button */}
            <button
              onClick={() => setShowChangeMarmot(true)}
              className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-600 text-xs font-semibold hover:bg-amber-100 transition-colors"
              title="Тарвага солих"
            >
              🎨 Солих
            </button>
            {!me.arrivedAt && (
              <button onClick={handleArrived}
                className="px-4 py-2 rounded-xl bg-emerald-500 text-white font-bold text-sm shadow hover:shadow-md hover:scale-105 transition-all whitespace-nowrap">
                ✅ Би ирлээ!
              </button>
            )}
            {me.arrivedAt && (
              <span className="text-emerald-600 font-bold text-sm">✅ Ирсэн</span>
            )}
          </div>
        )}

        {/* ── Participants grid ── */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-extrabold text-slate-700 text-lg">
              👥 Оролцогчид ({participants.length}/10)
            </h2>
            <button onClick={copyLink}
              className="text-sm px-3 py-1.5 rounded-lg bg-amber-100 text-amber-700 font-semibold hover:bg-amber-200 transition-colors">
              {copied ? "✅ Хуулагдлаа!" : "🔗 Линк хуулах"}
            </button>
          </div>

          {participants.length === 0 ? (
            <p className="text-center text-slate-400 py-8">Оролцогч байхгүй байна</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {participants.map((p) => (
                <ParticipantCard
                  key={p.userId}
                  participant={p}
                  scheduledAt={scheduledAt}
                  now={now}
                  endedAt={meeting.endedAt}
                  isMe={p.userId === userId}
                />
              ))}
              {/* Empty slots */}
              {Array.from({ length: Math.max(0, 10 - participants.length) }).map((_, i) => (
                <div key={`empty-${i}`}
                  className="flex flex-col items-center justify-center gap-2 p-4 rounded-2xl border-2 border-dashed border-slate-200 text-slate-300 aspect-square">
                  <span className="text-3xl">🐾</span>
                  <span className="text-xs">Чөлөөт</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Penalty Board ── */}
        <PenaltyBoard participants={participants} scheduledAt={scheduledAt} now={now} endedAt={meeting.endedAt} />

        {/* ── Random Picker link ── */}
        <Link
          href={`/meeting/${meetingId}/picker`}
          className="flex items-center justify-between w-full bg-gradient-to-r from-violet-500/10 to-purple-500/10 hover:from-violet-500/20 hover:to-purple-500/20 border border-violet-300/40 hover:border-violet-400/60 rounded-2xl px-5 py-4 transition-all duration-200 group"
        >
          <div className="flex items-center gap-3">
            <span className="text-2xl">🎰</span>
            <div>
              <p className="font-extrabold text-slate-700 group-hover:text-violet-700 transition-colors">
                Хүрд эргүүлэх
              </p>
              <p className="text-xs text-slate-400">Хүрд эргүүлж сонгоно</p>
            </div>
          </div>
          <span className="text-slate-300 group-hover:text-violet-500 group-hover:translate-x-1 transition-all text-lg">→</span>
        </Link>

        {/* ── Games link ── */}
        <Link
          href={`/meeting/${meetingId}/games`}
          className="flex items-center justify-between w-full bg-gradient-to-r from-emerald-500/10 to-teal-500/10 hover:from-emerald-500/20 hover:to-teal-500/20 border border-emerald-300/40 hover:border-emerald-400/60 rounded-2xl px-5 py-4 transition-all duration-200 group"
        >
          <div className="flex items-center gap-3">
            <span className="text-2xl">🎮</span>
            <div>
              <p className="font-extrabold text-slate-700 group-hover:text-emerald-700 transition-colors">
                Marmot Dash
              </p>
              <p className="text-xs text-slate-400">Хурлыг хүлээж байхдаа тоглоцгооё!</p>
            </div>
          </div>
          <span className="text-slate-300 group-hover:text-emerald-500 group-hover:translate-x-1 transition-all text-lg">→</span>
        </Link>

        {/* ── Whack-a-Marmot link ── */}
        <Link
          href={`/meeting/${meetingId}/whack`}
          className="flex items-center justify-between w-full bg-gradient-to-r from-amber-500/10 to-orange-500/10 hover:from-amber-500/20 hover:to-orange-500/20 border border-amber-300/40 hover:border-amber-400/60 rounded-2xl px-5 py-4 transition-all duration-200 group"
        >
          <div className="flex items-center gap-3">
            <span className="text-2xl">🔨</span>
            <div>
              <p className="font-extrabold text-slate-700 group-hover:text-amber-700 transition-colors">
                Тарвага цохих
              </p>
              <p className="text-xs text-slate-400">Нүхнээс гарч ирэх тарвагыг цохих!</p>
            </div>
          </div>
          <span className="text-slate-300 group-hover:text-amber-500 group-hover:translate-x-1 transition-all text-lg">→</span>
        </Link>

        {/* ── Footer ── */}
        <div className="text-center text-xs text-slate-400 pt-4">
          <button onClick={() => router.push("/")} className="hover:text-amber-500 transition-colors">
            ← Шинэ уулзалт үүсгэх
          </button>
        </div>
      </div>

      {/* ChangeMarmot modal */}
      {showChangeMarmot && me && (
        <ChangeMarmotModal
          meetingId={meetingId}
          userId={userId}
          currentMarmotId={me.marmotType}
          onClose={() => setShowChangeMarmot(false)}
        />
      )}
    </div>
  );
}
