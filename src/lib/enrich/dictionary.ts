import "server-only"

type DictionaryEntry = {
  phonetics?: { text?: string; audio?: string }[]
}

/**
 * Lấy file phát âm thật (giọng người) từ Free Dictionary API — miễn phí, không cần key.
 * Không bắt buộc: lỗi hoặc không tìm thấy thì trả về null, app sẽ dùng giọng đọc trình duyệt.
 */
export async function fetchAudio(term: string): Promise<{ uk: string | null; us: string | null }> {
  const empty = { uk: null, us: null }
  if (!/^[a-zA-Z' -]+$/.test(term) || term.split(" ").length > 3) return empty

  try {
    const res = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(term.toLowerCase())}`,
      { signal: AbortSignal.timeout(3000) }
    )
    if (!res.ok) return empty
    const data = (await res.json()) as DictionaryEntry[]
    const audios = data
      .flatMap((e) => e.phonetics ?? [])
      .map((p) => p.audio)
      .filter((a): a is string => typeof a === "string" && a.startsWith("https://"))

    return {
      uk: audios.find((a) => /-uk\.mp3$/.test(a)) ?? null,
      us: audios.find((a) => /-us\.mp3$/.test(a)) ?? audios.find((a) => !/-uk\.mp3$/.test(a)) ?? null,
    }
  } catch {
    return empty
  }
}
