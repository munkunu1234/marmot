"use client";

import { useState } from "react";
import { db } from "@/lib/firebase";
import { doc, setDoc } from "firebase/firestore";
import Image from "next/image";

const MARMOT_TYPES = [
  {
    id: "bulky",
    label: "Булкий",
    image: "/images/bulky.png",
    bg: "bg-orange-50",
    border: "border-orange-200",
  },
  {
    id: "sleepy",
    label: "Нойрмог",
    image: "/images/sleepy.png",
    bg: "bg-indigo-50",
    border: "border-indigo-200",
  },
  {
    id: "unlucky",
    label: "Азгүй",
    image: "/images/unlucky.png",
    bg: "bg-gray-50",
    border: "border-gray-200",
  },
  {
    id: "money-collector",
    label: "Мөнгөтэй",
    image: "/images/money-collector.png",
    bg: "bg-yellow-50",
    border: "border-yellow-200",
  },
  {
    id: "cinephile",
    label: "Киноманиак",
    image: "/images/cinephile.png",
    bg: "bg-red-50",
    border: "border-red-200",
  },
  {
    id: "cool",
    label: "Кул",
    image: "/images/cool.png",
    bg: "bg-teal-50",
    border: "border-teal-200",
  },
  {
    id: "shar-airag",
    label: "Бэнгүүрчин",
    image: "/images/shar-airag.png",
    bg: "bg-amber-50",
    border: "border-amber-200",
  },
  {
    id: "long-haired",
    label: "Гоё үстэй",
    image: "/images/long-haired.png",
    bg: "bg-pink-50",
    border: "border-pink-200",
  },
  {
    id: "bald",
    label: "Болд",
    image: "/images/bald.png",
    bg: "bg-stone-50",
    border: "border-stone-200",
  },
  {
    id: "casual",
    label: "Энгийн",
    image: "/images/casual.png",
    bg: "bg-green-50",
    border: "border-green-200",
  },
  {
    id: "foody",
    label: "Ховдог",
    image: "/images/foody.png",
    bg: "bg-orange-50",
    border: "border-orange-200",
  },
  {
    id: "smart",
    label: "Ухаантай",
    image: "/images/smart.png",
    bg: "bg-blue-50",
    border: "border-blue-200",
  },
  {
    id: "clumsy",
    label: "Тэнэг",
    image: "/images/clumsy.png",
    bg: "bg-lime-50",
    border: "border-lime-200",
  },
  {
    id: "muscly",
    label: "Булчинтай",
    image: "/images/muscly.png",
    bg: "bg-cyan-50",
    border: "border-cyan-200",
  },
  {
    id: "black-glasses",
    label: "Ганга",
    image: "/images/black-glasses.png",
    bg: "bg-zinc-50",
    border: "border-zinc-200",
  },
  {
    id: "cute",
    label: "Хөөрхөн",
    image: "/images/cute.png",
    bg: "bg-rose-50",
    border: "border-rose-200",
  },
  {
    id: "angry",
    label: "Уурлагч",
    image: "/images/angry.png",
    bg: "bg-red-50",
    border: "border-red-200",
  },
];

export default function MarmotSelector({
  userId,
  currentType,
}: {
  userId: string;
  currentType?: string;
}) {
  const [selected, setSelected] = useState<string>(currentType || "bulky");
  const [isUpdating, setIsUpdating] = useState(false);

  const handleSelect = async (marmotId: string) => {
    setIsUpdating(true);
    setSelected(marmotId);

    try {
      if (!db) {
        console.warn(
          "Firebase is not initialized. Please set your .env.local variables.",
        );
        alert(
          "Firebase холболт тохируулагдаагүй байна (.env.local шалгана уу)",
        );
        return;
      }
      const userRef = doc(db, "users", userId);
      // Update Firestore in real-time
      await setDoc(
        userRef,
        {
          marmotType: marmotId,
          updatedAt: Date.now(),
        },
        { merge: true },
      );
    } catch (error) {
      console.error("Төлөв шинэчлэхэд алдаа гарлаа:", error);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto p-6 md:p-10 bg-gradient-to-br from-orange-50 to-amber-50 rounded-[2.5rem] shadow-xl border border-orange-100/50">
      <h2 className="text-3xl font-extrabold text-center text-amber-900 mb-10 font-sans tracking-tight">
        Өөрийн тарвагыг сонгоно уу
      </h2>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 md:gap-8">
        {MARMOT_TYPES.map((marmot) => {
          const isSelected = selected === marmot.id;

          return (
            <div
              key={marmot.id}
              onClick={() => !isUpdating && handleSelect(marmot.id)}
              className={`
                relative flex flex-col items-center p-4 pb-5 rounded-[2rem] cursor-pointer
                transition-all duration-500 ease-out transform
                ${
                  isSelected
                    ? "bg-white border-2 border-amber-400 shadow-[0_15px_40px_rgb(0,0,0,0.12)] scale-105 z-10"
                    : `bg-white/70 border-2 border-transparent hover:bg-white hover:scale-105 hover:shadow-lg opacity-90 hover:opacity-100`
                }
              `}
            >
              <div className="relative w-28 h-28 md:w-32 md:h-32 mb-4 transition-transform duration-500 ease-in-out group-hover:scale-105">
                <Image
                  src={marmot.image}
                  alt={marmot.label}
                  fill
                  className="object-contain"
                  unoptimized
                />
              </div>

              <span
                className={`text-center font-bold text-base md:text-lg font-sans transition-colors duration-300 ${isSelected ? "text-amber-600" : "text-slate-700"}`}
              >
                {marmot.label}
              </span>

              {/* Loading Overlay */}
              {isUpdating && isSelected && (
                <div className="absolute inset-0 bg-white/70 rounded-2xl flex items-center justify-center backdrop-blur-sm z-20 transition-all">
                  <div className="animate-spin rounded-full h-10 w-10 border-4 border-amber-100 border-t-amber-500"></div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
