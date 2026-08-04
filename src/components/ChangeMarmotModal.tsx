"use client";

import { useState } from "react";
import Image from "next/image";
import { MARMOT_TYPES } from "@/lib/marmots";
import { updateMarmotType } from "@/lib/meetings";

interface Props {
  meetingId: string;
  userId: string;
  currentMarmotId: string;
  onClose: () => void;
}

export default function ChangeMarmotModal({
  meetingId,
  userId,
  currentMarmotId,
  onClose,
}: Props) {
  const [selected, setSelected] = useState(currentMarmotId);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (selected === currentMarmotId) { onClose(); return; }
    setSaving(true);
    try {
      await updateMarmotType(meetingId, userId, selected);
      localStorage.setItem("marmot_user_type", selected);
      onClose();
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white rounded-3xl shadow-2xl p-6 w-full max-w-lg animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-extrabold text-amber-900">🎨 Тарвага солих</h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 transition-colors text-2xl leading-none"
          >
            ×
          </button>
        </div>
        <p className="text-slate-500 text-sm mb-5">
          Шинэ тарвагаа сонгоод хадгалаарай — бусад хүмүүс realtime харна.
        </p>

        {/* Marmot grid */}
        <div className="grid grid-cols-5 sm:grid-cols-6 gap-2 mb-5 max-h-64 overflow-y-auto pr-1">
          {MARMOT_TYPES.map((m) => (
            <button
              key={m.id}
              onClick={() => setSelected(m.id)}
              className={`flex flex-col items-center gap-1 p-2 rounded-xl transition-all duration-150 ${
                selected === m.id
                  ? "bg-amber-100 ring-2 ring-amber-400 scale-110 shadow-md"
                  : "hover:bg-slate-50 hover:scale-105"
              }`}
            >
              <div className="relative w-10 h-10">
                <Image
                  src={m.image}
                  alt={m.label}
                  fill
                  className="object-contain"
                  unoptimized
                />
              </div>
              <span className="text-[9px] text-slate-600 font-medium text-center leading-tight">
                {m.label}
              </span>
            </button>
          ))}
        </div>

        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 transition-colors"
          >
            Цуцлах
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 text-white font-extrabold shadow hover:shadow-md hover:scale-[1.02] transition-all disabled:opacity-60 disabled:scale-100"
          >
            {saving ? "Хадгалж байна..." : "✅ Хадгалах"}
          </button>
        </div>
      </div>
    </div>
  );
}
