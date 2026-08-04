import SpinWheelPage from "@/components/SpinWheelPage";

export default async function PickerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SpinWheelPage meetingId={id} />;
}
