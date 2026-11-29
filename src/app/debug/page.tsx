import type { Metadata } from "next";
import { DebugClient } from "./DebugClient";

export const metadata: Metadata = { title: "Görüntü işleme testi · Kağıttan Oyuna" };

export default function DebugPage() {
  return <DebugClient />;
}
