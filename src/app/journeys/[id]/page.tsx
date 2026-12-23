import { JourneyDetail } from "@/components/journey-detail";

export default async function JourneyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <JourneyDetail journeyId={id} />;
}
