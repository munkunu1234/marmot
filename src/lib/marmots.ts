export const MARMOT_TYPES = [
  { id: "bulky", label: "Булкий", image: "/images/bulky.png" },
  { id: "sleepy", label: "Нойрмог", image: "/images/sleepy.png" },
  { id: "unlucky", label: "Азгүй", image: "/images/unlucky.png" },
  {
    id: "money-collector",
    label: "Мөнгөтэй",
    image: "/images/money-collector.png",
  },
  { id: "cinephile", label: "Киноманиак", image: "/images/cinephile.png" },
  { id: "cool", label: "Кул", image: "/images/cool.png" },
  { id: "shar-airag", label: "Бэнгүүрчин", image: "/images/shar-airag.png" },
  { id: "long-haired", label: "Гоё үстэй", image: "/images/long-haired.png" },
  { id: "bald", label: "Болд", image: "/images/bald.png" },
  { id: "casual", label: "Энгийн", image: "/images/casual.png" },
  { id: "foody", label: "Ховдог", image: "/images/foody.png" },
  { id: "smart", label: "Ухаантай", image: "/images/smart.png" },
  { id: "clumsy", label: "Тэнэг", image: "/images/clumsy.png" },
  { id: "muscly", label: "Булчинтай", image: "/images/muscly.png" },
  { id: "black-glasses", label: "Ганга", image: "/images/black-glasses.png" },
  { id: "cute", label: "Хөөрхөн", image: "/images/cute.png" },
  { id: "angry", label: "Уурлагч", image: "/images/angry.png" },
] as const;

export type MarmotId = (typeof MARMOT_TYPES)[number]["id"];

export function getMarmot(id: string) {
  return MARMOT_TYPES.find((m) => m.id === id) ?? MARMOT_TYPES[0];
}
