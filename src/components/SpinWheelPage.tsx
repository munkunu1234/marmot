"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { getMarmot } from "@/lib/marmots";
import { subscribeMeeting, pickRandomParticipant } from "@/lib/meetings";
import type { Meeting, Participant } from "@/types/meeting";

// ── Confetti ──────────────────────────────────────────────────────────────────

function ConfettiCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = (canvas.width = window.innerWidth);
    const H = (canvas.height = window.innerHeight);

    const COLORS = [
      "#f59e0b", "#ef4444", "#10b981", "#3b82f6",
      "#8b5cf6", "#ec4899", "#fbbf24", "#34d399",
    ];

    const particles = Array.from({ length: 120 }, () => ({
      x: W / 2 + (Math.random() - 0.5) * 400,
      y: H / 2 + (Math.random() - 0.5) * 100,
      vx: (Math.random() - 0.5) * 12,
      vy: -(Math.random() * 14 + 5),
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      size: Math.random() * 10 + 5,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.3,
      gravity: 0.35,
      alpha: 1,
    }));

    let raf: number;
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      let alive = false;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.rotation += p.rotSpeed;
        p.alpha = Math.max(0, p.alpha - 0.009);
        if (p.alpha > 0) alive = true;
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size / 2.5);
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
      className="fixed inset-0 pointer-events-none z-50"
    />
  );
}

// ── SpinWheel main ─────────────────────────────────────────────────────────────

interface Props {
  meetingId: string;
}

const SPIN_DURATION = 5000; // ms

export default function SpinWheelPage({ meetingId }: Props) {
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<Participant | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const wheelRef = useRef<HTMLDivElement>(null);
  const accRotation = useRef(0);
  const prevPickedAt = useRef<number | undefined>(undefined);

  useEffect(() => {
    const unsub = subscribeMeeting(
      meetingId,
      (m) => { if (m === null) setNotFound(true); else setMeeting(m); },
      setParticipants
    );
    return unsub;
  }, [meetingId]);

  // Sync winner from Firestore (another device spun)
  useEffect(() => {
    if (!meeting?.pickedUserId || !meeting.pickedAt) return;
    if (meeting.pickedAt === prevPickedAt.current) return;
    prevPickedAt.current = meeting.pickedAt;
    const w = participants.find((p) => p.userId === meeting.pickedUserId) ?? null;
    if (w && !spinning) {
      setWinner(w);
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 5000);
    }
  }, [meeting?.pickedUserId, meeting?.pickedAt, participants, spinning]);

  // ── Wheel geometry ───────────────────────────────────────────────────────────
  const n = participants.length;
  const WHEEL_PX = 380; // diameter
  const CARD_PX = n <= 4 ? 72 : n <= 7 ? 60 : n <= 10 ? 50 : 44;
  const RADIUS = WHEEL_PX / 2 - CARD_PX / 2 - 10;

  // ── Spin handler ─────────────────────────────────────────────────────────────
  const spin = useCallback(() => {
    if (spinning || n < 2 || !wheelRef.current) return;
    setSpinning(true);
    setWinner(null);
    setShowConfetti(false);

    const segAngle = 360 / n;
    const winnerIdx = Math.floor(Math.random() * n);
    const extraSpins = 6 + Math.floor(Math.random() * 4); // 6–9 full rotations
    // Clockwise rotation to land winnerIdx at the top pointer:
    const offset = ((360 - (winnerIdx * segAngle) % 360) % 360);
    const delta = offset + extraSpins * 360;
    const newRotation = accRotation.current + delta;
    accRotation.current = newRotation;

    wheelRef.current.style.transition = `transform ${SPIN_DURATION}ms cubic-bezier(0.2, 0.8, 0.05, 1)`;
    wheelRef.current.style.transform = `rotate(${newRotation}deg)`;

    setTimeout(async () => {
      const w = participants[winnerIdx];
      setWinner(w);
      setShowConfetti(true);
      setSpinning(false);
      setTimeout(() => setShowConfetti(false), 6000);
      await pickRandomParticipant(meetingId, w.userId).catch(console.error);
    }, SPIN_DURATION + 80);
  }, [spinning, n, participants, meetingId]);

  // ── Loading / not found states ────────────────────────────────────────────────
  if (notFound) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#0f0c29]">
        <p className="text-white text-2xl font-bold">Уулзалт олдсонгүй 😢</p>
        <Link href="/" className="px-6 py-2 rounded-xl bg-amber-400 text-white font-bold">
          Нүүр хуудас
        </Link>
      </div>
    );
  }

  if (!meeting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f0c29]">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-amber-200 border-t-amber-500" />
      </div>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0f0c29] via-[#302b63] to-[#24243e] flex flex-col items-center justify-center p-4 relative overflow-hidden select-none">
      {/* Ambient glow orbs */}
      <div className="absolute w-96 h-96 rounded-full bg-violet-600/20 blur-3xl top-10 -left-20 pointer-events-none" />
      <div className="absolute w-80 h-80 rounded-full bg-amber-500/15 blur-3xl bottom-10 -right-20 pointer-events-none" />

      {showConfetti && <ConfettiCanvas />}

      {/* Back */}
      <Link
        href={`/meeting/${meetingId}`}
        className="absolute top-5 left-5 text-white/60 hover:text-white text-sm font-medium transition-colors flex items-center gap-1"
      >
        ← Уулзалтад буцах
      </Link>

      {/* Title */}
      <div className="text-center mb-8">
        <p className="text-white/50 text-xs font-mono tracking-widest uppercase mb-1">
          {meeting.title}
        </p>
        <h1 className="text-4xl md:text-5xl font-extrabold text-white tracking-tight">
          🎰 Хүрд эргүүлэх
        </h1>
      </div>

      {/* ── Wheel ── */}
      <div
        className="relative flex items-center justify-center mb-10"
        style={{ width: WHEEL_PX, height: WHEEL_PX }}
      >
        {/* Outer glow ring */}
        <div
          className="absolute inset-0 rounded-full pointer-events-none"
          style={{
            boxShadow: "0 0 60px 10px rgba(245,158,11,0.35), inset 0 0 40px rgba(245,158,11,0.1)",
            border: "3px solid rgba(245,158,11,0.6)",
            borderRadius: "50%",
          }}
        />

        {/* Dashed inner ring decoration */}
        <div
          className="absolute rounded-full border-2 border-dashed border-white/10 pointer-events-none"
          style={{ inset: 12 }}
        />

        {/* Pointer (top center, outside the wheel) */}
        <div className="absolute -top-5 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div
            style={{
              width: 0,
              height: 0,
              borderLeft: "14px solid transparent",
              borderRight: "14px solid transparent",
              borderTop: "28px solid #f59e0b",
              filter: "drop-shadow(0 0 8px rgba(245,158,11,0.8))",
            }}
          />
        </div>

        {/* Rotating wheel */}
        <div
          ref={wheelRef}
          className="absolute inset-0"
          style={{ willChange: "transform" }}
        >
          {/* SVG spokes */}
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none"
            viewBox={`0 0 ${WHEEL_PX} ${WHEEL_PX}`}
          >
            {participants.map((_, i) => {
              const angle = (i * 360 / n - 90) * (Math.PI / 180);
              const cx = WHEEL_PX / 2;
              const cy = WHEEL_PX / 2;
              const x2 = cx + Math.cos(angle) * RADIUS;
              const y2 = cy + Math.sin(angle) * RADIUS;
              return (
                <line
                  key={i}
                  x1={cx} y1={cy}
                  x2={x2} y2={y2}
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="1.5"
                />
              );
            })}
          </svg>

          {/* Marmot cards */}
          {participants.map((p, i) => {
            const angle = (i * 360 / n - 90) * (Math.PI / 180);
            const x = Math.cos(angle) * RADIUS;
            const y = Math.sin(angle) * RADIUS;
            const marmot = getMarmot(p.marmotType);
            const isWinner = winner?.userId === p.userId;

            return (
              <div
                key={p.userId}
                className="absolute flex flex-col items-center gap-1"
                style={{
                  left: `calc(50% + ${x}px)`,
                  top: `calc(50% + ${y}px)`,
                  transform: "translate(-50%, -50%)",
                  width: CARD_PX,
                }}
              >
                <div
                  className={`rounded-full overflow-hidden transition-all duration-300 ${
                    isWinner
                      ? "ring-4 ring-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.9)] scale-110"
                      : "ring-2 ring-white/20"
                  }`}
                  style={{
                    width: CARD_PX,
                    height: CARD_PX,
                    background: isWinner
                      ? "rgba(245,158,11,0.2)"
                      : "rgba(255,255,255,0.08)",
                    backdropFilter: "blur(4px)",
                    position: "relative",
                  }}
                >
                  <Image
                    src={marmot.image}
                    alt={marmot.label}
                    fill
                    className="object-contain p-1"
                    unoptimized
                  />
                </div>
              </div>
            );
          })}

          {/* Center hub */}
          <div
            className="absolute rounded-full flex items-center justify-center"
            style={{
              width: 52,
              height: 52,
              left: "50%",
              top: "50%",
              transform: "translate(-50%, -50%)",
              background: "radial-gradient(circle, #f59e0b, #d97706)",
              boxShadow: "0 0 20px rgba(245,158,11,0.6)",
              zIndex: 10,
            }}
          >
            <span className="text-2xl">🐾</span>
          </div>
        </div>

        {/* Empty wheel placeholder */}
        {n === 0 && (
          <div className="absolute inset-0 flex items-center justify-center">
            <p className="text-white/40 text-sm text-center px-8">
              Оролцогч байхгүй байна
            </p>
          </div>
        )}
      </div>

      {/* Winner display */}
      {winner && !spinning && (
        <div className="mb-6 text-center animate-in fade-in zoom-in-95 duration-300">
          <div className="inline-flex flex-col items-center gap-3 bg-white/10 backdrop-blur-md rounded-3xl px-8 py-5 border border-amber-400/40 shadow-[0_0_30px_rgba(245,158,11,0.2)]">
            <div className="relative w-20 h-20 rounded-full overflow-hidden ring-4 ring-amber-400 shadow-[0_0_25px_rgba(245,158,11,0.7)]">
              <Image
                src={getMarmot(winner.marmotType).image}
                alt={winner.name}
                fill
                className="object-contain p-1"
                unoptimized
              />
            </div>
            <div>
              <p className="text-white/60 text-xs uppercase tracking-widest mb-0.5">Ялагч</p>
              <p className="text-2xl font-extrabold text-amber-300">{winner.name}</p>
              <p className="text-white/50 text-sm">{getMarmot(winner.marmotType).label}</p>
            </div>
            <p className="text-amber-400 font-bold animate-bounce text-sm">
              🎉 Энэ хүн хийнэ!
            </p>
          </div>
        </div>
      )}

      {/* Spin button */}
      <button
        onClick={spin}
        disabled={spinning || n < 2}
        className={`
          px-12 py-4 rounded-2xl font-extrabold text-lg shadow-2xl transition-all duration-200
          ${spinning
            ? "bg-white/10 text-white/40 cursor-not-allowed scale-95 border border-white/10"
            : n < 2
            ? "bg-white/5 text-white/30 cursor-not-allowed border border-white/10"
            : winner
            ? "bg-gradient-to-r from-violet-500 to-purple-600 text-white hover:scale-105 hover:shadow-[0_0_30px_rgba(139,92,246,0.5)] active:scale-95 border border-violet-400/50"
            : "bg-gradient-to-r from-amber-400 to-orange-500 text-white hover:scale-105 hover:shadow-[0_0_30px_rgba(245,158,11,0.5)] active:scale-95 border border-amber-300/50"
          }
        `}
      >
        {spinning ? (
          <span className="flex items-center gap-3">
            <span className="inline-block w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            Эргэж байна...
          </span>
        ) : winner ? (
          "🔄 Дахин эргүүлэх"
        ) : (
          "🎰 Эргүүлэх!"
        )}
      </button>

      {n < 2 && n > 0 && (
        <p className="mt-3 text-white/40 text-xs">
          Дор хаяж 2 оролцогч шаардлагатай
        </p>
      )}

      {/* Participant count */}
      <p className="mt-6 text-white/30 text-xs">
        {n} оролцогч хурд дээр байна
      </p>
    </div>
  );
}
