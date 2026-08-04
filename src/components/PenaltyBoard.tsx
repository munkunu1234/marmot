"use client";

import Image from "next/image";
import { getMarmot } from "@/lib/marmots";
import { calcPenalty, type Participant } from "@/types/meeting";

interface Props {
  participants: Participant[];
  scheduledAt: number;
  now: number;
  endedAt?: number;
}

export default function PenaltyBoard({ participants, scheduledAt, now, endedAt }: Props) {
  const ranked = [...participants]
    .map((p) => ({ ...p, penalty: calcPenalty(p, scheduledAt, now, endedAt) }))
    .filter((p) => p.penalty > 0)
    .sort((a, b) => b.penalty - a.penalty);

  if (ranked.length === 0) return null;

  const totalPenalty = ranked.reduce((sum, p) => sum + p.penalty, 0);

  return (
    <div className="w-full max-w-lg mx-auto mt-6">
      <div className="bg-white/90 backdrop-blur rounded-2xl shadow-lg border border-red-100 overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-red-500 to-orange-500 px-5 py-3 flex items-center justify-between">
          <h3 className="text-white font-extrabold text-base">💸 Торгуулийн самбар</h3>
          <span className="text-white/90 text-sm font-semibold">
            Нийт: {totalPenalty.toLocaleString()}₮
          </span>
        </div>

        {/* List */}
        <ul className="divide-y divide-slate-100">
          {ranked.map((p, i) => {
            const marmot = getMarmot(p.marmotType);
            const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}.`;
            return (
              <li key={p.userId} className="flex items-center gap-3 px-5 py-3">
                <span className="text-lg w-8 text-center">{medal}</span>
                <div className="relative w-10 h-10 flex-shrink-0">
                  <Image
                    src={marmot.image}
                    alt={marmot.label}
                    fill
                    className="object-contain"
                    unoptimized
                  />
                </div>
                <div className="flex-1">
                  <p className="font-bold text-sm text-slate-800">{p.name}</p>
                  <p className="text-xs text-slate-400">{marmot.label}</p>
                </div>
                <span className="font-extrabold text-red-500 tabular-nums text-sm">
                  {p.penalty.toLocaleString()}₮
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
