import type { MetadataRoute } from "next"

/** Cho phép "Thêm vào màn hình chính" trên điện thoại — mở lên như một app riêng. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MDUC04 — Sổ từ vựng thông minh",
    short_name: "MDUC04",
    description: "Lưu từ vựng theo chủ đề, ôn bằng flashcard và quiz.",
    lang: "vi",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#faf9fd",
    theme_color: "#7c3aed",
    icons: [
      { src: "/pwa-192.png", sizes: "192x192", type: "image/png" },
      { src: "/pwa-512.png", sizes: "512x512", type: "image/png" },
      { src: "/pwa-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Ôn flashcard", url: "/flashcards" },
      { name: "Thêm từ mới", url: "/add" },
      { name: "Quiz", url: "/quiz" },
    ],
  }
}
