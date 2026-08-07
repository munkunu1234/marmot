"use client";

import { useEffect, useRef, useCallback, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { getMarmot } from "@/lib/marmots";
import { saveGameScore, subscribeGameScores } from "@/lib/meetings";
import type { GameScore } from "@/types/meeting";

// ─── Game constants ────────────────────────────────────────────────────────

const CANVAS_W = 900;
const CANVAS_H = 380;
const GROUND_Y = 300;
const MARMOT_W = 64;
const MARMOT_H = 64;
const MARMOT_X = 100;
const GRAVITY = 0.7;
const JUMP_VY = -15;
const INITIAL_SPEED = 3;
const MAX_SPEED = 10;

interface Obstacle {
  x: number;
  w: number;
  h: number;
  color: string;
}

interface GameState {
  marmotY: number;
  vy: number;
  onGround: boolean;
  obstacles: Obstacle[];
  score: number;
  speed: number;
  frame: number;
  nextObstacleIn: number;
  dead: boolean;
  started: boolean;
}

function makeInitialState(): GameState {
  return {
    marmotY: GROUND_Y - MARMOT_H,
    vy: 0,
    onGround: true,
    obstacles: [],
    score: 0,
    speed: INITIAL_SPEED,
    frame: 0,
    nextObstacleIn: 90,
    dead: false,
    started: false,
  };
}

const OBSTACLE_COLORS = ["#f59e0b", "#ef4444", "#8b5cf6", "#10b981", "#3b82f6"];

function spawnObstacle(speed: number): Obstacle {
  const h = 30 + Math.random() * 50;
  return {
    x: CANVAS_W + 20,
    w: 22 + Math.random() * 18,
    h,
    color: OBSTACLE_COLORS[Math.floor(Math.random() * OBSTACLE_COLORS.length)],
  };
}

// ─── Component ─────────────────────────────────────────────────────────────

interface Props {
  meetingId: string;
  userId: string;
  name: string;
  marmotType: string;
}

export default function MarmotDash({ meetingId, userId, name, marmotType }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const marmotImg = useRef<HTMLImageElement | null>(null);
  const stateRef = useRef<GameState>(makeInitialState());
  const rafRef = useRef<number>(0);
  const router = useRouter();

  const [phase, setPhase] = useState<"idle" | "playing" | "dead">("idle");
  const [finalScore, setFinalScore] = useState(0);
  const [leaderboard, setLeaderboard] = useState<GameScore[]>([]);

  // Pre-load marmot image
  useEffect(() => {
    const m = getMarmot(marmotType);
    const img = new window.Image();
    img.src = m.image;
    marmotImg.current = img;
  }, [marmotType]);

  // Subscribe leaderboard
  useEffect(() => {
    return subscribeGameScores(meetingId, setLeaderboard);
  }, [meetingId]);

  // Draw one frame
  const draw = useCallback((s: GameState) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // ── Background ──
    const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    bg.addColorStop(0, "#0f0524");
    bg.addColorStop(1, "#1a0a3d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Stars
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    for (let i = 0; i < 40; i++) {
      const sx = (i * 137 + s.frame * 0.3) % CANVAS_W;
      const sy = (i * 73) % (GROUND_Y - 30);
      ctx.beginPath();
      ctx.arc(sx, sy, Math.random() < 0.1 ? 1.5 : 0.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // ── Ground ──
    const groundGrad = ctx.createLinearGradient(0, GROUND_Y, 0, CANVAS_H);
    groundGrad.addColorStop(0, "#1d4a2a");
    groundGrad.addColorStop(1, "#0d2215");
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);

    // Ground line glow
    ctx.strokeStyle = "#4ade80";
    ctx.shadowColor = "#4ade80";
    ctx.shadowBlur = 8;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(CANVAS_W, GROUND_Y);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // ── Marmot ──
    if (marmotImg.current?.complete) {
      // Squash/stretch on jump
      const scaleY = s.onGround ? 1 : (s.vy < 0 ? 1.15 : 0.9);
      const scaleX = s.onGround ? 1 : 0.9;
      ctx.save();
      ctx.translate(MARMOT_X + MARMOT_W / 2, s.marmotY + MARMOT_H / 2);
      ctx.scale(scaleX, scaleY);
      // Shadow on ground
      if (s.onGround) {
        ctx.fillStyle = "rgba(0,0,0,0.25)";
        ctx.beginPath();
        ctx.ellipse(0, MARMOT_H / 2 + 4, MARMOT_W / 2 - 4, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.drawImage(marmotImg.current, -MARMOT_W / 2, -MARMOT_H / 2, MARMOT_W, MARMOT_H);
      ctx.restore();
    }

    // ── Obstacles ──
    s.obstacles.forEach((obs) => {
      ctx.shadowColor = obs.color;
      ctx.shadowBlur = 12;
      const grad = ctx.createLinearGradient(obs.x, GROUND_Y - obs.h, obs.x + obs.w, GROUND_Y);
      grad.addColorStop(0, obs.color);
      grad.addColorStop(1, obs.color + "88");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(obs.x, GROUND_Y - obs.h, obs.w, obs.h, 4);
      ctx.fill();
      ctx.shadowBlur = 0;
    });

    // ── HUD ──
    // Score
    ctx.font = "bold 28px 'Inter', sans-serif";
    ctx.fillStyle = "#facc15";
    ctx.shadowColor = "#facc15";
    ctx.shadowBlur = 10;
    ctx.textAlign = "right";
    ctx.fillText(`${Math.floor(s.score)}м`, CANVAS_W - 20, 40);
    ctx.shadowBlur = 0;

    // Speed meter
    const speedPct = (s.speed - INITIAL_SPEED) / (MAX_SPEED - INITIAL_SPEED);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.beginPath();
    ctx.roundRect(CANVAS_W - 140, 52, 120, 6, 3);
    ctx.fill();
    const speedGrad = ctx.createLinearGradient(CANVAS_W - 140, 0, CANVAS_W - 20, 0);
    speedGrad.addColorStop(0, "#4ade80");
    speedGrad.addColorStop(1, "#ef4444");
    ctx.fillStyle = speedGrad;
    ctx.beginPath();
    ctx.roundRect(CANVAS_W - 140, 52, 120 * speedPct, 6, 3);
    ctx.fill();

    ctx.font = "11px 'Inter', sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.4)";
    ctx.textAlign = "right";
    ctx.fillText("ХУРД", CANVAS_W - 20, 75);

    // ── Game Over overlay ──
    if (s.dead) {
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }
  }, []);

  // Game loop
  const startGame = useCallback(() => {
    stateRef.current = makeInitialState();
    stateRef.current.started = true;
    setPhase("playing");
    setFinalScore(0);

    const loop = () => {
      const s = stateRef.current;
      if (s.dead) return;

      s.frame++;
      // Score
      s.score += s.speed * 0.04;
      // Ramp up speed
      s.speed = Math.min(MAX_SPEED, INITIAL_SPEED + s.score * 0.012);

      // Physics
      s.vy += GRAVITY;
      s.marmotY += s.vy;

      if (s.marmotY >= GROUND_Y - MARMOT_H) {
        s.marmotY = GROUND_Y - MARMOT_H;
        s.vy = 0;
        s.onGround = true;
      } else {
        s.onGround = false;
      }

      // Obstacles
      s.nextObstacleIn--;
      if (s.nextObstacleIn <= 0) {
        s.obstacles.push(spawnObstacle(s.speed));
        s.nextObstacleIn = Math.max(35, 90 - Math.floor(s.score * 0.15));
      }
      s.obstacles = s.obstacles
        .map((o) => ({ ...o, x: o.x - s.speed }))
        .filter((o) => o.x + o.w > -10);

      // Collision
      const mx = MARMOT_X + 8;
      const mw = MARMOT_W - 16;
      const my = s.marmotY + 8;
      const mh = MARMOT_H - 12;
      for (const obs of s.obstacles) {
        if (
          mx < obs.x + obs.w &&
          mx + mw > obs.x &&
          my < GROUND_Y &&
          my + mh > GROUND_Y - obs.h
        ) {
          s.dead = true;
          draw(s);
          const sc = Math.floor(s.score);
          setFinalScore(sc);
          setPhase("dead");
          saveGameScore(meetingId, {
            userId,
            name,
            marmotType,
            score: sc,
            savedAt: Date.now(),
          });
          return;
        }
      }

      draw(s);
      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
  }, [draw, meetingId, userId, name, marmotType]);

  // Jump
  const jump = useCallback(() => {
    const s = stateRef.current;
    if (phase === "idle") { startGame(); return; }
    if (phase === "dead") { startGame(); return; }
    if (s.onGround) {
      s.vy = JUMP_VY;
      s.onGround = false;
    }
  }, [phase, startGame]);

  // Keyboard & touch
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "ArrowUp") { e.preventDefault(); jump(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [jump]);

  // Initial draw (idle)
  useEffect(() => {
    if (phase === "idle") draw(stateRef.current);
  }, [phase, draw]);

  // Cleanup
  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  const marmot = getMarmot(marmotType);
  const myBest = leaderboard.find((s) => s.userId === userId)?.score ?? 0;

  const dummyLeaderboard = [
    { userId: "d1", name: "Болд", marmotType: "boss", score: 4500, savedAt: 0 },
    { userId: "d2", name: "Сарнай", marmotType: "sleepy", score: 3200, savedAt: 0 },
    { userId: "d3", name: "Тулга", marmotType: "cool", score: 2800, savedAt: 0 },
    { userId: "d4", name: "Уянга", marmotType: "ninja", score: 2100, savedAt: 0 },
    { userId: "d5", name: "Анар", marmotType: "clumsy", score: 1950, savedAt: 0 },
  ];
  const displayLeaderboard = leaderboard.length > 0 ? leaderboard : dummyLeaderboard;

  return (
    <div className="min-h-screen bg-[#0a0118] text-white flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
        <button
          onClick={() => router.back()}
          className="text-white/50 hover:text-white transition-colors text-sm flex items-center gap-2"
        >
          ← Буцах
        </button>
        <div className="flex items-center gap-2">
          <span className="text-xl">🎮</span>
          <span className="font-bold text-white/90">Marmot Dash</span>
        </div>
        <div className="text-sm text-white/40">
          Миний дээд: <span className="text-yellow-400 font-bold">{myBest}м</span>
        </div>
      </div>

      <div className="flex flex-1 gap-6 p-6 max-w-6xl mx-auto w-full">
        {/* Canvas area */}
        <div className="flex-1 flex flex-col gap-4">
          <div
            className="relative rounded-2xl overflow-hidden border border-white/10 shadow-2xl cursor-pointer"
            onClick={jump}
          >
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              className="w-full"
              style={{ imageRendering: "crisp-edges" }}
            />

            {/* Idle overlay */}
            {phase === "idle" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/40 backdrop-blur-sm">
                <Image src={marmot.image} alt={marmot.label} width={80} height={80} className="drop-shadow-2xl" />
                <div className="text-center">
                  <p className="text-2xl font-black text-white mb-1">Бэлэн үү?</p>
                  <p className="text-white/60 text-sm">Space эсвэл дэлгэц дарж эхлүүл</p>
                </div>
                <button
                  onClick={startGame}
                  className="px-8 py-3 bg-gradient-to-r from-violet-600 to-purple-600 rounded-xl font-bold text-lg hover:from-violet-500 hover:to-purple-500 transition-all shadow-lg shadow-violet-500/30"
                >
                  🏃 Эхлэх
                </button>
              </div>
            )}

            {/* Game Over overlay */}
            {phase === "dead" && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/60 backdrop-blur-sm">
                <div className="text-5xl">💥</div>
                <div className="text-center">
                  <p className="text-3xl font-black text-white mb-1">Битгий тэнэгт!</p>
                  <p className="text-white/60 text-sm">Гүйлт: <span className="text-yellow-400 font-bold text-lg">{finalScore}м</span></p>
                  {finalScore > myBest - finalScore && myBest <= finalScore && (
                    <p className="text-green-400 text-sm mt-1">🏆 Шинэ рекорд!</p>
                  )}
                </div>
                <button
                  onClick={startGame}
                  className="px-8 py-3 bg-gradient-to-r from-violet-600 to-purple-600 rounded-xl font-bold text-lg hover:from-violet-500 hover:to-purple-500 transition-all shadow-lg shadow-violet-500/30"
                >
                  🔄 Дахин тоглох
                </button>
              </div>
            )}
          </div>

          {/* Controls hint */}
          <div className="flex items-center justify-center gap-6 text-white/30 text-xs">
            <span>⬆ Дэлгэц дар</span>
            <span>·</span>
            <span>Space — үсрэх</span>
            <span>·</span>
            <span>Саадаас зайл!</span>
          </div>
        </div>

        {/* Leaderboard */}
        <div className="w-64 flex flex-col gap-3">
          <h2 className="font-bold text-white/80 text-sm uppercase tracking-wider flex items-center gap-2">
            <span>🏆</span> Шилдэг оноо
          </h2>
          {displayLeaderboard.length === 0 ? (
            <div className="text-center py-8 text-white/30 text-sm">
              <p>Одоохондоо хоосон</p>
              <p className="mt-1">Эхний тоглогч болоорой!</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {displayLeaderboard.slice(0, 10).map((entry, i) => {
                const m = getMarmot(entry.marmotType);
                const medals = ["🥇", "🥈", "🥉"];
                const isMe = entry.userId === userId;
                return (
                  <div
                    key={entry.userId}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-all ${
                      isMe
                        ? "bg-violet-500/20 border-violet-500/40"
                        : "bg-white/5 border-white/10"
                    }`}
                  >
                    <span className="text-base w-6 text-center shrink-0">
                      {medals[i] ?? `${i + 1}`}
                    </span>
                    <Image src={m.image} alt={m.label} width={28} height={28} className="shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-semibold truncate ${isMe ? "text-violet-300" : "text-white/80"}`}>
                        {entry.name} {isMe && "(Та)"}
                      </p>
                    </div>
                    <span className="text-yellow-400 font-bold text-sm shrink-0">
                      {entry.score}м
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
