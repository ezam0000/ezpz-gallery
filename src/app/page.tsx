import { LOTS } from "@/lib/lots";
import { GalleryClient } from "@/components/GalleryClient";

export default function HomePage() {
  return <GalleryClient lots={LOTS} />;
}
