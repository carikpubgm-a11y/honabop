import { MakerExplode } from "@/features/maker";

export default async function Page({ params }: PageProps<"/usta/buyurtma/[id]/detallar">) {
  const { id } = await params;
  return <MakerExplode id={id} />;
}
