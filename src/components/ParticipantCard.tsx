"use client";

import Image from "next/image";
import { getMarmot } from "@/lib/marmots";
import { calcPenalty, getParticipantStatus, type Participant } from "@/types/meeting";

interface Props {
  participant: Participant;
  scheduledAt: number;
  now: number;
  endedAt?: number;
  isMe: boolean;
}

const STATUS_CONFIG = {
  waiting:  { label: "Хүлээж байна", color: "bg-slate-100 text-slate-500", icon: "⏳" },
  "on-time": { label: "Цагтаа ирсэн", color: "bg-emerald-100 text-emerald-700", icon: "✅" },
  late:     { label: "Хоцорч байна", color: "bg-red-100 text-red-600", icon: "🚨" },
  arrived:  { label: "Ирсэн",         color: "bg-emerald-100 text-emerald-700", icon: "✅" },
};

export default function ParticipantCard({ participant, scheduledAt, now, endedAt, isMe }: Props) {
  const marmot = getMarmot(participant.marmotType);
  const status = getParticipantStatus(participant, scheduledAt, now);
  const penalty = calcPenalty(participant, scheduledAt, now, endedAt);
  const cfg = STATUS_CONFIG[status];

  return (
    <div
      className={`
        relative flex flex-col items-center gap-2 p-4 rounded-2xl
        transition-all duration-300
        ${isMe
          ? "ring-2 ring-amber-400 bg-amber-50 shadow-lg"
          : "bg-white/80 shadow-sm hover:shadow-md"}
      `}
    >
      {/* Avatar */}
      <div className="relative w-20 h-20">
        <Image
          src={marmot.image}
          alt={marmot.label}
          fill
          className="object-contain"
          unoptimized
        />
      </div>

      {/* Name */}
      <p className="font-bold text-sm text-slate-800 text-center leading-tight">
        {participant.name}
        {isMe && <span className="ml-1 text-amber-500 text-xs">(Та)</span>}
      </p>

      {/* Marmot label */}
      <p className="text-xs text-slate-400">{marmot.label}</p>

      {/* Status badge */}
      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${cfg.color}`}>
        {cfg.icon} {cfg.label}
      </span>

      {/* Penalty */}
      {penalty > 0 && (
        <div className="mt-1 text-center">
          <p className="text-lg font-extrabold text-red-500 tabular-nums">
            {penalty.toLocaleString()}₮
          </p>
          <p className="text-[10px] text-red-400">торгууль</p>
        </div>
      )}
    </div>
  );
}
