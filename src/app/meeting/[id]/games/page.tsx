import GamesPage from "@/components/GamesPage";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <GamesPage meetingId={id} />;
}
