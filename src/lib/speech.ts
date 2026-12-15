"use client"

/** uk/us: tiếng Anh; zh: tiếng Trung phổ thông. */
export type Accent = "uk" | "us" | "zh"

const VOICE_LANG: Record<Accent, string> = { uk: "en-GB", us: "en-US", zh: "zh-CN" }

/** Giọng đọc mặc định của một ngôn ngữ học. */
export function accentOf(lang: "en" | "zh" | undefined): Accent {
  return lang === "zh" ? "zh" : "uk"
}

let currentAudio: HTMLAudioElement | null = null

function pickVoice(lang: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null
  const all = window.speechSynthesis.getVoices()
  let voices = all.filter((v) => v.lang.replace("_", "-").startsWith(lang))
  // Không có giọng zh-CN thì dùng tạm giọng tiếng Trung khác (zh-TW, zh-HK)
  if (!voices.length && lang.startsWith("zh")) voices = all.filter((v) => v.lang.toLowerCase().startsWith("zh") || v.lang.toLowerCase().startsWith("cmn"))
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
  const lang = VOICE_LANG[accent]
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
