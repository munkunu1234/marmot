"use client";

import { useEffect, useRef, useCallback, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { getMarmot } from "@/lib/marmots";
import { saveGameScore, subscribeGameScores } from "@/lib/meetings";
import type { GameScore } from "@/types/meeting";
import type { MarmotParticipant } from "@/components/WhackPage";

// ─── Constants ────────────────────────────────────────────────────────────────

const COLS = 3;
const ROWS = 3;
const TOTAL_HOLES = COLS * ROWS;
const GAME_DURATION = 45;
const BASE_APPEAR_MS = 950;
const MIN_APPEAR_MS = 380;
const MARMOT_SHOW_MS = 1300;

// ─── Types ────────────────────────────────────────────────────────────────────

interface Hole {
  id: number;
  participant: MarmotParticipant | null;
  visible: boolean;
  hit: boolean;
  ripple: boolean;
}

interface Props {
  meetingId: string;
  userId: string;
  name: string;
  marmotType: string;
  allParticipants: MarmotParticipant[];
}

// ─── Cloud decoration ─────────────────────────────────────────────────────────

function Cloud({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <div
      className="absolute pointer-events-none"
      style={{
        left: `${x}%`,
        top: `${y}%`,
        transform: `scale(${scale})`,
        opacity: 0.85,
      }}
    >
      <div
        style={{
          width: 80,
          height: 36,
          background: "white",
          borderRadius: "50px",
          position: "relative",
          boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
        }}
      >
        <div
          style={{
            position: "absolute",
            width: 44,
            height: 44,
            background: "white",
            borderRadius: "50%",
            top: -18,
            left: 12,
          }}
        />
        <div
          style={{
            position: "absolute",
            width: 34,
            height: 34,
            background: "white",
            borderRadius: "50%",
            top: -12,
            left: 36,
          }}
        />
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function WhackaMarmot({
  meetingId,
  userId,
  name,
  marmotType,
  allParticipants,
}: Props) {
  const router = useRouter();

  const [phase, setPhase] = useState<"idle" | "playing" | "dead">("idle");
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION);
  const [holes, setHoles] = useState<Hole[]>(() =>
    Array.from({ length: TOTAL_HOLES }, (_, i) => ({
      id: i,
      participant: null,
      visible: false,
      hit: false,
      ripple: false,
    }))
  );
  const [leaderboard, setLeaderboard] = useState<GameScore[]>([]);
  const [finalScore, setFinalScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [comboDisplay, setComboDisplay] = useState<{ text: string; key: number } | null>(null);
  const [hitFlash, setHitFlash] = useState<number | null>(null);
  const [scorePopups, setScorePopups] = useState<{ id: number; holeId: number; pts: number }[]>([]);

  const phaseRef = useRef(phase);
  const scoreRef = useRef(score);
  const comboRef = useRef(combo);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const spawnRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holesRef = useRef(holes);
  const timeLeftRef = useRef(timeLeft);
  const popupIdRef = useRef(0);

  phaseRef.current = phase;
  scoreRef.current = score;
  comboRef.current = combo;
  holesRef.current = holes;
  timeLeftRef.current = timeLeft;

  // Only meeting participants as the marmot pool
  const pool = allParticipants.length > 0 ? allParticipants : [{ name, marmotType }];

  useEffect(() => {
    return subscribeGameScores(meetingId, setLeaderboard);
  }, [meetingId]);

  const scheduleSpawn = useCallback(() => {
    if (phaseRef.current !== "playing") return;
    const elapsed = GAME_DURATION - timeLeftRef.current;
    const delay = Math.max(MIN_APPEAR_MS, BASE_APPEAR_MS - elapsed * 10);

    spawnRef.current = setTimeout(() => {
      if (phaseRef.current !== "playing") return;

      const emptyIds = holesRef.current.filter((h) => !h.visible).map((h) => h.id);
      if (emptyIds.length > 0) {
        const holeId = emptyIds[Math.floor(Math.random() * emptyIds.length)];
        const participant = pool[Math.floor(Math.random() * pool.length)];

        setHoles((prev) =>
          prev.map((h) =>
            h.id === holeId
              ? { ...h, participant, visible: true, hit: false, ripple: false }
              : h
          )
        );

        // Auto-hide
        setTimeout(() => {
          setHoles((prev) =>
            prev.map((h) =>
              h.id === holeId && !h.hit
                ? { ...h, visible: false, participant: null }
                : h
            )
          );
        }, MARMOT_SHOW_MS);
      }

      scheduleSpawn();
    }, delay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pool]);

  const startGame = useCallback(() => {
    if (spawnRef.current) clearTimeout(spawnRef.current);
    if (timerRef.current) clearInterval(timerRef.current);
    setScore(0);
    setTimeLeft(GAME_DURATION);
    setCombo(0);
    setFinalScore(0);
    setHitFlash(null);
    setComboDisplay(null);
    setScorePopups([]);
    setHoles(
      Array.from({ length: TOTAL_HOLES }, (_, i) => ({
        id: i,
        participant: null,
        visible: false,
        hit: false,
        ripple: false,
      }))
    );
    setPhase("playing");
  }, []);

  useEffect(() => {
    if (phase !== "playing") return;
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timerRef.current!);
          const sc = scoreRef.current;
          setFinalScore(sc);
          setPhase("dead");
          saveGameScore(meetingId, { userId, name, marmotType, score: sc, savedAt: Date.now() });
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [phase, meetingId, userId, name, marmotType]);

  useEffect(() => {
    if (phase !== "playing") return;
    scheduleSpawn();
    return () => { if (spawnRef.current) clearTimeout(spawnRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const handleHit = useCallback((holeId: number) => {
    if (phaseRef.current !== "playing") return;
    setHoles((prev) => {
      const hole = prev.find((h) => h.id === holeId);
      if (!hole || !hole.visible || hole.hit) return prev;

      const newCombo = comboRef.current + 1;
      comboRef.current = newCombo;
      setCombo(newCombo);

      const mult = newCombo >= 5 ? 4 : newCombo >= 3 ? 3 : newCombo >= 2 ? 2 : 1;
      const gained = mult * 10;
      scoreRef.current += gained;
      setScore(scoreRef.current);
      setHitFlash(holeId);

      const pid = ++popupIdRef.current;
      setScorePopups((p) => [...p, { id: pid, holeId, pts: gained }]);
      setTimeout(() => setScorePopups((p) => p.filter((x) => x.id !== pid)), 900);

      if (newCombo >= 2) {
        const text =
          newCombo >= 5 ? "🔥 ГАЛТ КОМБО!" : newCombo >= 3 ? "⚡ КОМБО!" : "✨ ДАВХАР!";
        setComboDisplay({ text, key: Date.now() });
        setTimeout(() => setComboDisplay(null), 900);
      }

      setTimeout(() => setHitFlash(null), 280);

      return prev.map((h) =>
        h.id === holeId ? { ...h, hit: true, visible: false, participant: null, ripple: true } : h
      );
    });
  }, []);

  const handleBgClick = useCallback(() => {
    if (phaseRef.current !== "playing") return;
    comboRef.current = 0;
    setCombo(0);
  }, []);

  const myBest = leaderboard.find((s) => s.userId === userId)?.score ?? 0;

  const dummyLeaderboard = [
    { userId: "d1", name: "Болд", marmotType: "boss", score: 4500, savedAt: 0 },
    { userId: "d2", name: "Сарнай", marmotType: "sleepy", score: 3200, savedAt: 0 },
    { userId: "d3", name: "Тулга", marmotType: "cool", score: 2800, savedAt: 0 },
    { userId: "d4", name: "Уянга", marmotType: "ninja", score: 2100, savedAt: 0 },
    { userId: "d5", name: "Анар", marmotType: "clumsy", score: 1950, savedAt: 0 },
  ];
  const displayLeaderboard = leaderboard.length > 0 ? leaderboard : dummyLeaderboard;

  const timerPct = (timeLeft / GAME_DURATION) * 100;
  const timerColor = timeLeft > 20 ? "#16a34a" : timeLeft > 10 ? "#ca8a04" : "#dc2626";
  const timerBg = timeLeft > 20 ? "#4ade80" : timeLeft > 10 ? "#fde047" : "#f87171";

  return (
    <div className="min-h-screen flex flex-col overflow-hidden" style={{ fontFamily: "'Inter', sans-serif" }}>

      {/* Sky */}
      <div
        className="relative flex-shrink-0"
        style={{
          background: "linear-gradient(to bottom, #60b8e8 0%, #a8d8f0 70%, #c8ebf5 100%)",
          paddingBottom: "0",
        }}
      >
        {/* Clouds */}
        <Cloud x={8} y={10} scale={0.9} />
        <Cloud x={55} y={5} scale={1.1} />
        <Cloud x={78} y={15} scale={0.75} />

        {/* Header */}
        <div className="relative z-10 flex items-center justify-between px-5 py-3">
          <button
            onClick={() => router.back()}
            className="font-bold text-sm transition-colors"
            style={{ color: "rgba(10,50,90,0.65)" }}
          >
            ← Буцах
          </button>
          <div className="flex items-center gap-2">
            <span className="text-xl">🔨</span>
            <span className="font-black text-lg" style={{ color: "#1a3a5c" }}>
              Тарвага цохих
            </span>
          </div>
          <div className="text-sm font-semibold" style={{ color: "rgba(10,50,90,0.55)" }}>
            Дээд:{" "}
            <span className="font-black" style={{ color: "#92400e" }}>
              {myBest}
            </span>
          </div>
        </div>

        {/* HUD */}
        <div className="flex gap-3 px-5 pb-4 max-w-2xl mx-auto w-full">
          {[
            { label: "Оноо", value: `${score}`, color: "#92400e" },
            { label: "Хугацаа", value: `${timeLeft}с`, color: timerColor },
            {
              label: "Комбо",
              value: `×${combo}`,
              color: combo >= 5 ? "#b91c1c" : combo >= 3 ? "#c2410c" : combo >= 2 ? "#b45309" : "#6b7280",
            },
          ].map((item) => (
            <div
              key={item.label}
              className="flex-1 rounded-2xl px-4 py-2.5"
              style={{
                background: "rgba(255,255,255,0.65)",
                backdropFilter: "blur(8px)",
                border: "1.5px solid rgba(255,255,255,0.85)",
                boxShadow: "0 2px 10px rgba(0,0,0,0.08)",
              }}
            >
              <p
                className="text-xs uppercase tracking-wider font-bold"
                style={{ color: "rgba(10,50,90,0.45)" }}
              >
                {item.label}
              </p>
              <p
                className="text-2xl font-black leading-tight tabular-nums"
                style={{ color: item.color }}
              >
                {item.value}
              </p>
            </div>
          ))}
        </div>

        {/* Timer bar */}
        <div className="px-5 pb-3 max-w-2xl mx-auto w-full">
          <div
            className="h-2 rounded-full overflow-hidden"
            style={{ background: "rgba(0,0,0,0.12)" }}
          >
            <div
              className="h-full rounded-full transition-all duration-1000"
              style={{
                width: `${timerPct}%`,
                backgroundColor: timerBg,
                boxShadow: `0 0 8px ${timerBg}`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Ground — grass hill */}
      <div
        className="flex flex-1 relative"
        style={{
          background: "linear-gradient(to bottom, #4ade80 0%, #22c55e 15%, #16a34a 40%, #15803d 100%)",
        }}
      >
        {/* Horizon bump */}
        <div
          className="absolute top-0 left-0 right-0 pointer-events-none"
          style={{
            height: 28,
            background: "linear-gradient(to bottom, #86efac, #4ade80)",
            borderRadius: "0 0 50% 50% / 0 0 100% 100%",
            transform: "scaleX(1.1)",
          }}
        />

        {/* Main game area */}
        <div className="flex flex-1 gap-4 px-5 py-5 max-w-2xl mx-auto w-full items-start">

          {/* Playing field */}
          <div className="flex-1 flex flex-col gap-3">

            {/* IDLE */}
            {phase === "idle" && (
              <div className="flex flex-col items-center justify-center gap-6 py-12">
                <div className="text-center">
                  <div className="text-7xl mb-4 drop-shadow-lg">🔨</div>
                  <h2
                    className="text-4xl font-black mb-3"
                    style={{
                      color: "#14532d",
                      textShadow: "0 2px 8px rgba(0,0,0,0.12)",
                    }}
                  >
                    Тарвага цохих
                  </h2>
                  <p
                    className="text-sm max-w-xs mx-auto leading-relaxed"
                    style={{ color: "rgba(10,80,30,0.7)" }}
                  >
                    Нүхнээс гарч ирэх тарвагыг цохих.
                    <br />
                    Дараалан цохивол комбо авна!
                  </p>
                  {pool.length > 0 && (
                    <p className="text-xs mt-3 font-semibold" style={{ color: "rgba(10,80,30,0.5)" }}>
                      {pool.length} оролцогч: {pool.map((p) => p.name).join(", ")}
                    </p>
                  )}
                </div>
                <button
                  onClick={startGame}
                  className="px-10 py-4 rounded-2xl font-black text-xl text-white transition-all transform hover:scale-105 active:scale-95"
                  style={{
                    background: "linear-gradient(135deg, #f59e0b, #d97706)",
                    boxShadow: "0 8px 24px rgba(217,119,6,0.4)",
                  }}
                >
                  🎮 Эхлэх
                </button>
              </div>
            )}

            {/* PLAYING */}
            {phase === "playing" && (
              <div className="relative" onClick={handleBgClick}>
                {/* Combo popup */}
                {comboDisplay && (
                  <div
                    className="absolute inset-0 flex items-center justify-center pointer-events-none z-50"
                    key={comboDisplay.key}
                  >
                    <span
                      className="font-black text-4xl drop-shadow-xl"
                      style={{
                        color:
                          combo >= 5
                            ? "#ef4444"
                            : combo >= 3
                            ? "#f97316"
                            : "#fbbf24",
                        animation: "fadeOutUp 0.9s ease forwards",
                        textShadow: "0 2px 12px rgba(0,0,0,0.25)",
                      }}
                    >
                      {comboDisplay.text}
                    </span>
                  </div>
                )}

                <div
                  className="grid gap-5"
                  style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)` }}
                >
                  {holes.map((hole) => (
                    <div key={hole.id} className="relative">
                      {/* Per-hole score popup */}
                      {scorePopups
                        .filter((p) => p.holeId === hole.id)
                        .map((p) => (
                          <div
                            key={p.id}
                            className="absolute font-black pointer-events-none"
                            style={{
                              left: "50%",
                              top: "-8px",
                              transform: "translateX(-50%)",
                              color: p.pts > 10 ? "#f97316" : "#fbbf24",
                              fontSize: p.pts > 10 ? "20px" : "16px",
                              animation: "scoreFloat 0.9s ease forwards",
                              textShadow: "0 1px 6px rgba(0,0,0,0.35)",
                              zIndex: 60,
                            }}
                          >
                            +{p.pts}
                          </div>
                        ))}
                      <HoleCell
                        hole={hole}
                        onHit={handleHit}
                        hitFlash={hitFlash === hole.id}
                        phase={phase}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* GAME OVER */}
            {phase === "dead" && (
              <div className="flex flex-col items-center justify-center gap-5 py-8">
                <div
                  className="flex flex-col items-center gap-5 rounded-3xl p-10 w-full max-w-sm"
                  style={{
                    background: "rgba(255,255,255,0.7)",
                    backdropFilter: "blur(14px)",
                    border: "2px solid rgba(255,255,255,0.9)",
                    boxShadow: "0 12px 40px rgba(0,0,0,0.1)",
                  }}
                >
                  <div className="text-6xl">🎉</div>
                  <div className="text-center">
                    <h2 className="text-3xl font-black mb-2" style={{ color: "#14532d" }}>
                      Дууслаа!
                    </h2>
                    <p className="text-sm" style={{ color: "rgba(10,80,30,0.6)" }}>
                      Нийт оноо:{" "}
                      <span className="font-black text-2xl" style={{ color: "#92400e" }}>
                        {finalScore}
                      </span>
                    </p>
                    {finalScore >= myBest && finalScore > 0 && (
                      <p className="text-sm font-bold mt-2" style={{ color: "#15803d" }}>
                        🏆 Шинэ рекорд!
                      </p>
                    )}
                  </div>
                  <button
                    onClick={startGame}
                    className="px-10 py-4 rounded-2xl font-black text-lg text-white transition-all transform hover:scale-105 active:scale-95 w-full"
                    style={{
                      background: "linear-gradient(135deg, #7c3aed, #6d28d9)",
                      boxShadow: "0 6px 20px rgba(109,40,217,0.35)",
                    }}
                  >
                    🔄 Дахин тоглох
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Leaderboard */}
          <div
            className="w-44 flex flex-col gap-2 rounded-2xl p-3 flex-shrink-0"
            style={{
              background: "rgba(255,255,255,0.45)",
              backdropFilter: "blur(8px)",
              border: "1.5px solid rgba(255,255,255,0.7)",
            }}
          >
            <h2
              className="text-xs uppercase tracking-wider font-black px-1 flex items-center gap-1"
              style={{ color: "#14532d" }}
            >
              🏆 Шилдэг
            </h2>
            {leaderboard.length === 0 ? (
              <p className="text-center text-xs py-4" style={{ color: "rgba(10,80,30,0.4)" }}>
                Одоохондоо хоосон
              </p>
            ) : (
              leaderboard.slice(0, 10).map((entry, i) => {
                const m = getMarmot(entry.marmotType);
                const medals = ["🥇", "🥈", "🥉"];
                const isMe = entry.userId === userId;
                return (
                  <div
                    key={entry.userId}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-xl"
                    style={{
                      background: isMe
                        ? "rgba(217,119,6,0.18)"
                        : "rgba(255,255,255,0.5)",
                      border: isMe
                        ? "1.5px solid rgba(217,119,6,0.4)"
                        : "1.5px solid rgba(255,255,255,0.6)",
                    }}
                  >
                    <span className="text-xs w-4 text-center shrink-0">
                      {medals[i] ?? `${i + 1}`}
                    </span>
                    <Image
                      src={m.image}
                      alt={m.label}
                      width={20}
                      height={20}
                      className="shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p
                        className="text-xs font-bold truncate"
                        style={{ color: isMe ? "#92400e" : "#14532d" }}
                      >
                        {entry.name}
                      </p>
                    </div>
                    <span
                      className="text-xs font-black shrink-0"
                      style={{ color: "#92400e" }}
                    >
                      {entry.score}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <style>{`
        /*
          marmotRise: the marmot container starts at translateY(160%)
          (below the cell, hidden by overflow:hidden on cell)
          and rises to translateY(0%) where the front mound hides its lower half.
          The X centering is done by absolute left/right, NOT by transform,
          so animations only need to control translateY.
        */
        @keyframes marmotRise {
          0%   { transform: translateY(160%); }
          55%  { transform: translateY(-8%); }
          72%  { transform: translateY(4%); }
          88%  { transform: translateY(-2%); }
          100% { transform: translateY(0%); }
        }
        @keyframes marmotHit {
          0%   { transform: translateY(0%) scale(1) rotate(0deg); opacity: 1; }
          18%  { transform: translateY(-25%) scale(1.35) rotate(-18deg); filter: brightness(3.5) saturate(0.2); }
          42%  { transform: translateY(8%) scale(0.9) rotate(10deg); opacity: 0.8; }
          100% { transform: translateY(180%) scale(0.5); opacity: 0; }
        }
        @keyframes rippleOut {
          0%   { transform: translate(-50%,-50%) scale(0.3); opacity: 0.9; }
          100% { transform: translate(-50%,-50%) scale(3.5); opacity: 0; }
        }
        @keyframes fadeOutUp {
          0%   { opacity: 1; transform: translateX(-50%) translateY(0); }
          100% { opacity: 0; transform: translateX(-50%) translateY(-48px); }
        }
        @keyframes scoreFloat {
          0%   { opacity: 1; transform: translateX(-50%) translateY(0); }
          100% { opacity: 0; transform: translateX(-50%) translateY(-38px); }
        }
        @keyframes holeFlash {
          0%   { box-shadow: 0 0 0 0 rgba(251,191,36,0.8); }
          100% { box-shadow: 0 0 0 20px rgba(251,191,36,0); }
        }
      `}</style>
    </div>
  );
}

// ─── HoleCell — half-body pop from hole ───────────────────────────────────────

interface HoleCellProps {
  hole: Hole;
  onHit: (id: number) => void;
  hitFlash: boolean;
  phase: "idle" | "playing" | "dead";
}

function HoleCell({ hole, onHit, hitFlash, phase }: HoleCellProps) {
  const p = hole.participant;
  const m = p ? getMarmot(p.marmotType) : null;
  const canHit = phase === "playing" && hole.visible && !hole.hit;
  const showMarmot = hole.visible || hole.hit;

  return (
    /*
      LAYER ORDER (bottom → top):
        z:1  Grass ground
        z:2  Back dirt mound (full hill, behind marmot)
        z:3  Dark hole oval (visual depth)
        z:4  MARMOT — rises from below cell
        z:5  Front dirt mound — IN FRONT of marmot, hides its lower body
        z:6  Mound rim highlight
        z:7  Grass blades (foreground)
        z:20 Name badge
        z:25 Hit ripple
        z:30 Hit flash

      The cell has overflow:hidden so the marmot (starting at translateY(160%))
      is clipped below the cell until it rises up. The FRONT MOUND (z:5)
      covers the marmot from the hole lip downward, showing only the head.
    */
    <div
      className="relative select-none"
      style={{ aspectRatio: "1", overflow: "hidden", borderRadius: 18 }}
    >
      {/* z:1 — Grass ground */}
      <div
        className="absolute inset-0"
        style={{
          background: "radial-gradient(ellipse at 50% 25%, #6ee7a0 0%, #22c55e 45%, #15803d 100%)",
        }}
      />

      {/* z:2 — Back dirt mound (full hill) */}
      <div
        className="absolute"
        style={{
          left: "8%", right: "8%",
          /* top 32% → bottom 8%: the hill occupies the center-bottom of cell */
          top: "32%", bottom: "8%",
          background:
            "radial-gradient(ellipse at 48% 38%, #ca8a04 0%, #92400e 35%, #78350f 65%, #3b1a06 100%)",
          borderRadius: "50% 50% 46% 46% / 42% 42% 58% 58%",
          boxShadow: "0 5px 20px rgba(0,0,0,0.28), inset 0 3px 10px rgba(255,180,80,0.12)",
          zIndex: 2,
        }}
      />

      {/* z:3 — Dark hole oval (purely visual, sits on top of mound back) */}
      <div
        className="absolute"
        style={{
          /*
            Hole center at ~52% from top, ~50% from left.
            Width: 52% of cell. Height: 22% of cell.
            These values control where the marmot appears to emerge from.
          */
          left: "24%", right: "24%",
          top: "38%",
          height: "22%",
          borderRadius: "50%",
          background: "radial-gradient(ellipse at 50% 38%, #1a0700 0%, #0a0300 100%)",
          boxShadow: "inset 0 4px 16px rgba(0,0,0,0.98), 0 2px 6px rgba(0,0,0,0.3)",
          border: "2px solid rgba(50,15,0,0.6)",
          zIndex: 3,
        }}
      />

      {/*
        z:4 — MARMOT
        Positioned as a sibling to the hole (NOT inside it).
        Uses left/right for horizontal centering (no transform-X needed).
        Animation only controls translateY:
          translateY(160%) = hidden below cell (clipped by overflow:hidden)
          translateY(0%)   = risen position where head is visible above hole
        The front mound (z:5) covers the body from hole-lip downward.
      */}
      {m && showMarmot && (
        <div
          className="absolute"
          style={{
            /*
              left:14%, right:14% → marmot width = 72% of cell.
              bottom:20% → marmot's bottom edge is 20% above cell bottom.
              Since marmot image is square (72%×72% of cell),
              marmot top = 100% - 20% - 72% = 8% from top → head visible ✓
              The front mound (top:55%) covers marmot body from 55% downward.
            */
            left: "14%", right: "14%",
            bottom: "20%",
            zIndex: 4,
            cursor: canHit ? "pointer" : "default",
            animation: hole.hit
              ? "marmotHit 0.42s cubic-bezier(.4,0,.6,1) forwards"
              : "marmotRise 0.32s cubic-bezier(.22,1,.36,1) forwards",
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (canHit) onHit(hole.id);
          }}
        >
          <Image
            src={m.image}
            alt={m.label}
            width={140}
            height={140}
            className="w-full h-auto block"
            style={{
              filter: hitFlash
                ? "brightness(4) saturate(0) drop-shadow(0 0 16px rgba(255,220,50,1))"
                : "drop-shadow(0 -6px 14px rgba(0,0,0,0.55))",
              transition: "filter 0.1s",
              userSelect: "none",
              WebkitUserSelect: "none",
            }}
            draggable={false}
          />
        </div>
      )}

      {/*
        z:5 — FRONT DIRT MOUND
        This is the KEY element. It sits IN FRONT of the marmot and
        hides the marmot's body from the hole lip (top:55%) downward.
        The marmot's head (above 55%) remains visible.
        This mimics the real-world effect of a marmot poking its head
        out of a hole in the ground.
      */}
      <div
        className="absolute pointer-events-none"
        style={{
          left: "8%", right: "8%",
          top: "55%",   /* ← hole lip: marmot body below this is hidden */
          bottom: "8%",
          background:
            "radial-gradient(ellipse at 48% 15%, #b45309 0%, #92400e 40%, #78350f 70%, #3b1a06 100%)",
          /* Convex top edge that curves over the hole opening */
          borderRadius: "46% 46% 50% 50% / 28% 28% 72% 72%",
          boxShadow: "0 -2px 8px rgba(0,0,0,0.2), inset 0 4px 12px rgba(255,160,60,0.08)",
          zIndex: 5,
        }}
      />

      {/* z:6 — Mound rim highlight (light arc on top edge of front mound) */}
      <div
        className="absolute pointer-events-none"
        style={{
          left: "14%", right: "14%",
          top: "54%",
          height: "7%",
          background: "linear-gradient(to bottom, rgba(254,215,120,0.28), transparent)",
          borderRadius: "50%",
          zIndex: 6,
        }}
      />

      {/* z:7 — Grass blades at front of cell (foreground decoration) */}
      <svg
        viewBox="0 0 100 20"
        className="absolute bottom-0 left-0 w-full pointer-events-none"
        style={{ zIndex: 7 }}
        preserveAspectRatio="none"
      >
        {[
          { x: 3,  h: 14, lean: -5, c: "#15803d" },
          { x: 11, h: 10, lean:  4, c: "#16a34a" },
          { x: 20, h: 16, lean: -3, c: "#4ade80" },
          { x: 28, h: 11, lean:  5, c: "#22c55e" },
          { x: 37, h: 13, lean: -4, c: "#15803d" },
          { x: 46, h:  9, lean:  3, c: "#4ade80" },
          { x: 54, h: 15, lean: -5, c: "#16a34a" },
          { x: 62, h: 11, lean:  4, c: "#22c55e" },
          { x: 70, h: 14, lean: -3, c: "#4ade80" },
          { x: 78, h: 10, lean:  4, c: "#15803d" },
          { x: 86, h: 16, lean: -4, c: "#16a34a" },
          { x: 94, h:  9, lean:  3, c: "#22c55e" },
          { x: 7,  h:  7, lean:  2, c: "#4ade80" },
          { x: 50, h:  6, lean: -2, c: "#15803d" },
        ].map((b, i) => (
          <line
            key={i}
            x1={b.x} y1={20}
            x2={b.x + b.lean} y2={20 - b.h}
            stroke={b.c}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        ))}
      </svg>

      {/* z:20 — Participant name badge (floats above marmot head) */}
      {m && hole.visible && !hole.hit && p && (
        <div
          className="absolute pointer-events-none"
          style={{
            left: "50%",
            /* Place name badge just above where marmot head appears */
            top: "6%",
            transform: "translateX(-50%)",
            background: "rgba(0,0,0,0.75)",
            color: "rgba(255,255,255,0.95)",
            fontSize: "10px",
            fontWeight: 800,
            padding: "2px 8px",
            borderRadius: "20px",
            whiteSpace: "nowrap",
            zIndex: 20,
            letterSpacing: "0.03em",
            boxShadow: "0 2px 8px rgba(0,0,0,0.35)",
          }}
        >
          {p.name}
        </div>
      )}

      {/* z:25 — Hit ripple at hole center */}
      {hole.ripple && (
        <div
          className="absolute pointer-events-none"
          style={{
            left: "50%",
            top: "49%",
            width: "40%",
            aspectRatio: "1",
            transform: "translate(-50%, -50%)",
            border: "3px solid rgba(251,191,36,0.9)",
            borderRadius: "50%",
            animation: "rippleOut 0.55s ease forwards",
            zIndex: 25,
          }}
        />
      )}

      {/* z:30 — Hit flash glow on cell border */}
      {hitFlash && (
        <div
          className="absolute inset-0 rounded-3xl pointer-events-none"
          style={{
            animation: "holeFlash 0.3s ease forwards",
            zIndex: 30,
          }}
        />
      )}
    </div>
  );
}
