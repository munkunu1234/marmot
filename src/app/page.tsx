import MeetingCreator from "@/components/MeetingCreator";

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-orange-50 via-amber-50 to-yellow-50 flex flex-col items-center justify-center p-4 py-14">
      {/* Hero */}
      <div className="text-center mb-10 max-w-xl">
        <div className="text-6xl mb-4">🐾</div>
        <h1 className="text-4xl md:text-5xl font-extrabold text-amber-900 mb-3 tracking-tight leading-tight">
          Тарваганы Уулзалт
        </h1>
        <p className="text-slate-600 text-base">
          Найзуудтайгаа уулзалт товлоорой. Хоцорсон хүн торгуул төлнө —{" "}
          <strong className="text-amber-700">1 минут = 1,000₮</strong>
        </p>
      </div>

      <MeetingCreator />

      <p className="mt-10 text-xs text-slate-400">Built with Next.js & Firebase 🔥</p>
    </main>
  );
}
