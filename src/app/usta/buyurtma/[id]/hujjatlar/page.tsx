import { MakerDocuments } from "@/features/maker";

export default async function Page({ params }: PageProps<"/usta/buyurtma/[id]/hujjatlar">) {
  const { id } = await params;
  return <MakerDocuments id={id} />;
}
