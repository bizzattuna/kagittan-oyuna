import Link from "next/link";

export default function Home() {
  return (
    <main style={{ maxWidth: 560, margin: "0 auto", padding: 24, lineHeight: 1.5 }}>
      <h1>Kağıttan Oyuna</h1>
      <p>Kağıda çiz, fotoğrafını çek, saniyeler içinde oyna.</p>
      <ul>
        <li>
          <b>Siyah</b>: zemin ve duvarlar
        </li>
        <li>
          <b style={{ color: "#e63946" }}>Kırmızı</b>: tuzak (başa döndürür)
        </li>
        <li>
          <b style={{ color: "#2a9d8f" }}>Yeşil</b>: bitiş bayrağı
        </li>
        <li>
          <b style={{ color: "#3a86ff" }}>Mavi</b>: başlangıç noktası
        </li>
      </ul>
      <p>
        <Link href="/debug" style={{ fontSize: 18, fontWeight: 600 }}>
          Görüntü işleme testini aç →
        </Link>
      </p>
      <p style={{ color: "#666", fontSize: 14 }}>
        Bu, çekirdek modülün geliştirici sürümü. Kamera ekranı, düzeltme editörü ve paylaşım sonraki adımlarda geliyor.
      </p>
    </main>
  );
}
