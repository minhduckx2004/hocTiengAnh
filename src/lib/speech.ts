"use client"

export type Accent = "uk" | "us"

let currentAudio: HTMLAudioElement | null = null

function pickVoice(lang: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.replace("_", "-").startsWith(lang))
  // Ưu tiên giọng tự nhiên (Google / Microsoft Online Natural)
  return (
    voices.find((v) => /natural|online/i.test(v.name)) ??
    voices.find((v) => /google/i.test(v.name)) ??
    voices[0] ??
    null
  )
}

function speakWithSynthesis(text: string, accent: Accent, rate = 0.95) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return
  const synth = window.speechSynthesis
  synth.cancel()
  const utter = new SpeechSynthesisUtterance(text)
  const lang = accent === "uk" ? "en-GB" : "en-US"
  utter.lang = lang
  utter.rate = rate
  const voice = pickVoice(lang)
  if (voice) utter.voice = voice
  synth.speak(utter)
}

/** Phát âm: dùng file audio thật nếu có, không thì giọng đọc của trình duyệt. */
export function speak(text: string, accent: Accent = "uk", audioUrl?: string | null) {
  if (typeof window === "undefined") return
  currentAudio?.pause()
  if (audioUrl) {
    const audio = new Audio(audioUrl)
    currentAudio = audio
    audio.play().catch(() => speakWithSynthesis(text, accent))
    return
  }
  speakWithSynthesis(text, accent)
}

// Một số trình duyệt nạp danh sách giọng bất đồng bộ
if (typeof window !== "undefined" && "speechSynthesis" in window) {
  window.speechSynthesis.getVoices()
}
