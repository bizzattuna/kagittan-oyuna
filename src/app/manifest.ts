import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kağıttan Oyuna",
    short_name: "Kağıttan Oyuna",
    description: "Kağıda çizdiğin bölümü fotoğrafla, saniyeler içinde oyna.",
    start_url: "/",
    display: "fullscreen",
    orientation: "landscape",
    background_color: "#fdfcf7",
    theme_color: "#fdfcf7",
    lang: "tr",
    icons: [{ src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
  };
}
