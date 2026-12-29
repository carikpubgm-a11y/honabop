import { MakerOrder } from "@/features/maker";

export default async function Page({ params }: PageProps<"/usta/buyurtma/[id]">) {
  const { id } = await params;
  return <MakerOrder id={id} />;
}
