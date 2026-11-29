import { SharedResultScreen } from "@/features/results/results-screen";

export default async function SharedResultPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <SharedResultScreen token={token} />;
}
