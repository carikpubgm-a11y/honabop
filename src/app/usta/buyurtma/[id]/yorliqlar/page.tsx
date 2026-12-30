import { MakerLabels } from "@/features/maker";

export default async function Page({ params }: PageProps<"/usta/buyurtma/[id]/yorliqlar">) {
  const { id } = await params;
  return <MakerLabels id={id} />;
}
