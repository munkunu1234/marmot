"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { MARMOT_TYPES } from "@/lib/marmots";
import { createMeeting } from "@/lib/meetings";

function generateUserId() {
  return "u_" + Math.random().toString(36).substring(2, 10);
}

function getUserId(): string {
  if (typeof window === "undefined") return generateUserId();
  let id = localStorage.getItem("marmot_user_id");
  if (!id) {
    id = generateUserId();
    localStorage.setItem("marmot_user_id", id);
  }
  return id;
}

export default function MeetingCreator() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  // Start with SSR-safe defaults; sync from localStorage after hydration
  const [selectedMarmot, setSelectedMarmot] = useState<string>(MARMOT_TYPES[0].id);
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [dateStr, setDateStr] = useState(() => {
    const d = new Date();
    d.setMinutes(d.getMinutes() + 30);
    return d.toISOString().slice(0, 16);
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Hydrate saved profile from localStorage after mount (avoids SSR mismatch)
  useEffect(() => {
    const savedMarmot = localStorage.getItem("marmot_user_type");
    const savedName = localStorage.getItem("marmot_user_name");
    if (savedMarmot) setSelectedMarmot(savedMarmot);
    if (savedName) setName(savedName);
  }, []);

  const handleStep1 = () => {
    if (!name.trim()) { setError("Нэрээ оруулна уу"); return; }
    setError("");
    // Remember name + avatar for future sessions
    localStorage.setItem("marmot_user_name", name.trim());
    localStorage.setItem("marmot_user_type", selectedMarmot);
    setStep(2);
  };

  const handleCreate = async () => {
    if (!title.trim()) { setError("Уулзалтын нэр оруулна уу"); return; }
    const scheduledAt = new Date(dateStr).getTime();
    if (isNaN(scheduledAt) || scheduledAt < Date.now() - 60_000) {
      setError("Цаг буруу байна"); return;
    }
    setError("");
    setLoading(true);
    try {
      const userId = getUserId();
      const id = await createMeeting(title.trim(), scheduledAt, {
        userId,
        name: name.trim(),
        marmotType: selectedMarmot,
      });
      router.push(`/meeting/${id}`);
    } catch (e) {
      console.error(e);
      setError("Алдаа гарлаа. Дахин оролдоно уу.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto">
      {step === 1 ? (
        /* ── Step 1: Avatar + Name ── */
        <div className="bg-white/80 backdrop-blur rounded-3xl shadow-xl p-6 md:p-10 border border-amber-100">
          <h2 className="text-2xl font-extrabold text-amber-900 mb-1 text-center">
            Өөрийн тарвагыг сонгоно уу
          </h2>
          <p className="text-center text-slate-500 text-sm mb-6">Нэр, дүрийг нэг удаа сонгосон дахин сонгох шаардлагагүй</p>

          {/* Avatar grid */}
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-9 gap-3 mb-6">
            {MARMOT_TYPES.map((m) => (
              <button
                key={m.id}
                onClick={() => setSelectedMarmot(m.id)}
                className={`
                  flex flex-col items-center gap-1 p-2 rounded-2xl transition-all duration-200
                  ${selectedMarmot === m.id
                    ? "bg-amber-100 ring-2 ring-amber-400 scale-110 shadow-md"
                    : "hover:bg-slate-50 hover:scale-105"}
                `}
              >
                <div className="relative w-12 h-12">
                  <Image src={m.image} alt={m.label} fill className="object-contain" unoptimized />
                </div>
                <span className="text-[10px] text-slate-600 font-medium leading-tight text-center">{m.label}</span>
              </button>
            ))}
          </div>

          {/* Name input */}
          <div className="mb-4">
            <label className="block text-sm font-semibold text-slate-700 mb-1">Таны нэр</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleStep1()}
              placeholder="Жишээ нь: Мунх"
              maxLength={20}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-400 text-slate-800 font-semibold text-base"
            />
          </div>

          {error && <p className="text-red-500 text-sm mb-3">{error}</p>}

          <button
            onClick={handleStep1}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 text-white font-extrabold text-base shadow-md hover:shadow-lg hover:scale-[1.02] transition-all duration-200"
          >
            Үргэлжлүүлэх →
          </button>
        </div>
      ) : (
        /* ── Step 2: Meeting details ── */
        <div className="bg-white/80 backdrop-blur rounded-3xl shadow-xl p-6 md:p-10 border border-amber-100">
          {/* Selected avatar preview */}
          <div className="flex items-center gap-3 mb-6 pb-5 border-b border-slate-100">
            <button onClick={() => setStep(1)} className="text-slate-400 hover:text-slate-600 transition-colors text-sm">← Буцах</button>
            <div className="relative w-12 h-12">
              <Image
                src={MARMOT_TYPES.find((m) => m.id === selectedMarmot)!.image}
                alt={selectedMarmot}
                fill
                className="object-contain"
                unoptimized
              />
            </div>
            <div>
              <p className="font-extrabold text-slate-800">{name}</p>
              <p className="text-xs text-slate-400">{MARMOT_TYPES.find((m) => m.id === selectedMarmot)!.label}</p>
            </div>
          </div>

          <h2 className="text-2xl font-extrabold text-amber-900 mb-6">Уулзалт товлох</h2>

          <div className="space-y-4 mb-6">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Уулзалтын нэр</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Жишээ нь: 7 хоногийн уулзалт"
                maxLength={60}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-400 text-slate-800 font-semibold"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Цаг хугацаа</label>
              <input
                type="datetime-local"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-400 text-slate-800 font-semibold"
              />
            </div>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-5 text-sm text-amber-800">
            ⚠️ <strong>Торгуулийн дүрэм:</strong> 1 минут хоцролт = <strong>1,000₮</strong>
          </div>

          {error && <p className="text-red-500 text-sm mb-3">{error}</p>}

          <button
            onClick={handleCreate}
            disabled={loading}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 text-white font-extrabold text-base shadow-md hover:shadow-lg hover:scale-[1.02] transition-all duration-200 disabled:opacity-60 disabled:scale-100"
          >
            {loading ? "Үүсгэж байна..." : "🐾 Уулзалт үүсгэх"}
          </button>
        </div>
      )}
    </div>
  );
}
