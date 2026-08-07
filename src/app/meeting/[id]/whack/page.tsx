import WhackPage from "@/components/WhackPage";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <WhackPage meetingId={id} />;
}
