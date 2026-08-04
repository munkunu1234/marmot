"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import { MARMOT_TYPES } from "@/lib/marmots";
import { pickRandomParticipant } from "@/lib/meetings";
import type { Participant } from "@/types/meeting";

interface Props {
  meetingId: string;
  participants: Participant[];
  /** The currently saved picked userId from Firestore */
  pickedUserId?: string;
  pickedAt?: number;
}

/** Simple deterministic confetti burst rendered in a canvas overlay */
function ConfettiCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    const COLORS = ["#f59e0b", "#ef4444", "#10b981", "#3b82f6", "#8b5cf6", "#ec4899"];
    const particles = Array.from({ length: 80 }, () => ({
      x: canvas.width / 2 + (Math.random() - 0.5) * 200,
      y: canvas.height / 2,
      vx: (Math.random() - 0.5) * 8,
      vy: -(Math.random() * 10 + 4),
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      size: Math.random() * 8 + 4,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.3,
      gravity: 0.3,
      alpha: 1,
    }));

    let raf: number;
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.rotation += p.rotSpeed;
        p.alpha = Math.max(0, p.alpha - 0.012);
        if (p.alpha > 0) alive = true;
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size / 2);
        ctx.restore();
      }
      if (alive) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
}

export default function RandomPicker({
  meetingId,
  participants,
  pickedUserId,
  pickedAt,
}: Props) {
  const [spinning, setSpinning] = useState(false);
  const [displayIdx, setDisplayIdx] = useState(0);
  const [localPicked, setLocalPicked] = useState<Participant | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const spinRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const prevPickedAt = useRef<number | undefined>(undefined);

  // When pickedAt changes from Firestore, reveal the winner
  useEffect(() => {
    if (!pickedUserId || !pickedAt) return;
    if (pickedAt === prevPickedAt.current) return;
    prevPickedAt.current = pickedAt;

    const winner = participants.find((p) => p.userId === pickedUserId) ?? null;
    setLocalPicked(winner);
    setShowConfetti(true);
    setTimeout(() => setShowConfetti(false), 4000);
  }, [pickedUserId, pickedAt, participants]);

  const spin = useCallback(async () => {
    if (spinning || participants.length < 2) return;
    setSpinning(true);
    setLocalPicked(null);
    setShowConfetti(false);

    // Fast spin for ~2.5s, then slow to a stop
    let interval = 60;
    let elapsed = 0;

    const tick = () => {
      setDisplayIdx((i) => (i + 1) % participants.length);
      elapsed += interval;

      if (elapsed < 2000) {
        interval = 60;
      } else if (elapsed < 3000) {
        interval = 120 + (elapsed - 2000) * 0.3;
      } else {
        // Stop
        if (spinRef.current) clearInterval(spinRef.current);
        const winnerIdx = Math.floor(Math.random() * participants.length);
        const winner = participants[winnerIdx];
        setDisplayIdx(winnerIdx);

        // Persist to Firestore
        pickRandomParticipant(meetingId, winner.userId).catch(console.error);

        setLocalPicked(winner);
        setShowConfetti(true);
        setSpinning(false);
        setTimeout(() => setShowConfetti(false), 4000);
        return;
      }

      spinRef.current = setTimeout(tick, interval);
    };

    spinRef.current = setTimeout(tick, interval);
  }, [spinning, participants, meetingId]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (spinRef.current) clearTimeout(spinRef.current);
    };
  }, []);

  if (participants.length === 0) return null;

  const displayParticipant = participants[displayIdx % participants.length];
  const displayMarmot = MARMOT_TYPES.find((m) => m.id === displayParticipant?.marmotType) ?? MARMOT_TYPES[0];

  return (
    <div className="w-full">
      <div className="bg-white/90 backdrop-blur rounded-2xl shadow-lg border border-purple-100 overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-violet-500 to-purple-500 px-5 py-3 flex items-center justify-between">
          <h3 className="text-white font-extrabold text-base">🎰 Хэн хийх вэ?</h3>
          <span className="text-white/80 text-xs">Санамсаргүй сонгогч</span>
        </div>

        <div className="p-5 flex flex-col items-center gap-4 relative min-h-[160px]">
          {showConfetti && <ConfettiCanvas />}

          {/* Spinner display */}
          <div
            className={`relative flex flex-col items-center gap-2 transition-all duration-300 ${
              spinning ? "opacity-80 scale-95" : "scale-100"
            }`}
          >
            <div
              className={`relative rounded-2xl p-3 transition-all duration-300 ${
                localPicked && !spinning
                  ? "bg-gradient-to-br from-amber-100 to-orange-100 ring-4 ring-amber-400 shadow-xl scale-110"
                  : spinning
                  ? "bg-purple-50 ring-2 ring-purple-300 animate-pulse"
                  : "bg-slate-50 ring-2 ring-slate-200"
              }`}
            >
              <div className="relative w-24 h-24">
                <Image
                  src={displayMarmot.image}
                  alt={displayMarmot.label}
                  fill
                  className="object-contain"
                  unoptimized
                />
              </div>
            </div>

            <div className="text-center">
              <p
                className={`font-extrabold text-lg transition-all ${
                  localPicked && !spinning ? "text-amber-700" : "text-slate-600"
                }`}
              >
                {spinning ? displayParticipant?.name ?? "..." : (localPicked?.name ?? (pickedUserId ? participants.find(p => p.userId === pickedUserId)?.name : "?"))}
              </p>
              {localPicked && !spinning && (
                <p className="text-sm text-amber-500 font-semibold animate-bounce">
                  🎉 Энэ хүн хийнэ!
                </p>
              )}
            </div>
          </div>

          {/* Spin button */}
          <button
            onClick={spin}
            disabled={spinning || participants.length < 2}
            className={`
              px-8 py-3 rounded-xl font-extrabold text-base shadow-md transition-all duration-200
              ${spinning
                ? "bg-slate-200 text-slate-400 cursor-not-allowed scale-95"
                : "bg-gradient-to-r from-violet-500 to-purple-500 text-white hover:shadow-lg hover:scale-[1.04] active:scale-95"
              }
              disabled:opacity-50 disabled:scale-100
            `}
          >
            {spinning ? (
              <span className="flex items-center gap-2">
                <span className="inline-block w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                Эргэж байна...
              </span>
            ) : localPicked ? (
              "🔄 Дахин эргүүлэх"
            ) : (
              "🎰 Эргүүлэх!"
            )}
          </button>

          {participants.length < 2 && (
            <p className="text-xs text-slate-400">
              Сонгохын тулд дор хаяж 2 оролцогч шаардлагатай
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
