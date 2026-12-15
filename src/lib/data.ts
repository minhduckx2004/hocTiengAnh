import "server-only"

import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { cache } from "react"

import { LANG_COOKIE, parseLang } from "@/lib/lang"
import { createClient } from "@/lib/supabase/server"
import { normalize } from "@/lib/text"
import type { Folder, FolderWithCount, Lang, Word } from "@/lib/types"

/** Lấy user hiện tại (đã xác thực JWT). Chưa đăng nhập → chuyển về /login. */
export const getUser = cache(async () => {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const claims = data?.claims
  if (!claims?.sub) redirect("/login")
  return { id: claims.sub, email: (claims.email as string | undefined) ?? "" }
})

/** Ngôn ngữ đang học (lưu trong cookie, mặc định tiếng Anh). */
export const getLang = cache(async (): Promise<Lang> => {
  const store = await cookies()
  return parseLang(store.get(LANG_COOKIE)?.value)
})

/** Folder của một ngôn ngữ (mặc định: ngôn ngữ đang học). */
export const getFolders = cache(async (lang?: Lang): Promise<FolderWithCount[]> => {
  await getUser()
  const language = lang ?? (await getLang())
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("folders")
    .select("*, words(count)")
    .eq("language", language)
    .order("created_at", { ascending: true })
  if (error) throw error
  return (data ?? []).map(({ words, ...folder }) => ({
    ...(folder as Folder),
    word_count: (words as { count: number }[] | null)?.[0]?.count ?? 0,
  }))
})

/** id của folder + tất cả folder con cháu. */
export function descendantIds(folders: Folder[], rootId: string) {
  const ids = new Set([rootId])
  let changed = true
  while (changed) {
    changed = false
    for (const f of folders) {
      if (f.parent_id && ids.has(f.parent_id) && !ids.has(f.id)) {
        ids.add(f.id)
        changed = true
      }
    }
  }
  return [...ids]
}

export type WordFilter = "all" | "due" | "hard" | "new" | "unsorted"

/** Ngôn ngữ của một folder (null nếu không tồn tại / không phải của mình). */
export async function getFolderLanguage(id: string): Promise<Lang | null> {
  await getUser()
  const supabase = await createClient()
  const { data } = await supabase.from("folders").select("language").eq("id", id).maybeSingle()
  return data ? parseLang(data.language) : null
}

/**
 * Từ vựng theo folder (gồm folder con) hoặc toàn bộ từ của ngôn ngữ đang học.
 * Folder đã thuộc về một ngôn ngữ nên khi có folderId thì không lọc thêm.
 */
export async function getWords(opts: { folderId?: string | null; filter?: WordFilter; lang?: Lang } = {}) {
  await getUser()
  const supabase = await createClient()
  let query = supabase.from("words").select("*").order("created_at", { ascending: false }).limit(3000)

  if (opts.folderId) {
    const folders = await getFolders(opts.lang)
    query = query.in("folder_id", descendantIds(folders, opts.folderId))
  } else {
    query = query.eq("language", opts.lang ?? (await getLang()))
  }
  switch (opts.filter) {
    case "due":
      query = query.lte("due_at", new Date().toISOString()).gt("srs_state", 0)
      break
    case "hard":
      query = query.eq("is_hard", true)
      break
    case "new":
      query = query.eq("srs_state", 0)
      break
    case "unsorted":
      query = query.is("folder_id", null)
      break
  }

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as Word[]
}

export async function getWord(id: string) {
  await getUser()
  const supabase = await createClient()
  const { data, error } = await supabase.from("words").select("*").eq("id", id).maybeSingle()
  if (error) throw error
  return data as Word | null
}

/** Thẻ cần ôn: thẻ đến hạn (đã học) + tối đa `newLimit` từ mới. */
export async function getStudyQueue(opts: { folderId?: string | null; newLimit?: number }) {
  await getUser()
  const lang = await getLang()
  const supabase = await createClient()
  const now = new Date().toISOString()
  const folderIds = opts.folderId ? descendantIds(await getFolders(), opts.folderId) : null

  let dueQuery = supabase
    .from("words")
    .select("*")
    .gt("srs_state", 0)
    .lte("due_at", now)
    .order("due_at", { ascending: true })
    .limit(200)
  let newQuery = supabase
    .from("words")
    .select("*")
    .eq("srs_state", 0)
    .order("created_at", { ascending: true })
    .limit(opts.newLimit ?? 20)
  if (folderIds) {
    dueQuery = dueQuery.in("folder_id", folderIds)
    newQuery = newQuery.in("folder_id", folderIds)
  } else {
    dueQuery = dueQuery.eq("language", lang)
    newQuery = newQuery.eq("language", lang)
  }

  const [due, fresh] = await Promise.all([dueQuery, newQuery])
  if (due.error) throw due.error
  if (fresh.error) throw fresh.error
  return { due: (due.data ?? []) as Word[], fresh: (fresh.data ?? []) as Word[] }
}

export type DashboardStats = {
  total: number
  dueNow: number
  newCount: number
  mastered: number
  hard: number
  streak: number
  activeToday: boolean
  week: { date: string; label: string; active: boolean; count: number }[]
}

const VN_TZ = "Asia/Ho_Chi_Minh"
const dayKey = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: VN_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d)

export async function getDashboardStats(): Promise<DashboardStats> {
  await getUser()
  const lang = await getLang()
  const supabase = await createClient()
  const now = new Date().toISOString()
  const head = { count: "exact" as const, head: true }
  const words = () => supabase.from("words").select("id", head).eq("language", lang)

  // Số liệu theo ngôn ngữ đang học; chuỗi ngày học tính chung cả hai ngôn ngữ
  const [total, dueNow, newCount, mastered, hard, activity] = await Promise.all([
    words(),
    words().gt("srs_state", 0).lte("due_at", now),
    words().eq("srs_state", 0),
    // "Đã thuộc": độ bền trí nhớ từ 21 ngày trở lên
    words().gte("stability", 21),
    words().eq("is_hard", true),
    supabase.rpc("activity_days", { p_days: 120 }),
  ])

  const counts = new Map<string, number>()
  for (const row of (activity.data ?? []) as { day: string; reviews: number; quizzes: number }[]) {
    counts.set(row.day, Number(row.reviews) + Number(row.quizzes))
  }

  // Chuỗi ngày liên tiếp có học (hôm nay chưa học thì tính đến hôm qua)
  const today = new Date()
  const activeToday = (counts.get(dayKey(today)) ?? 0) > 0
  let streak = 0
  for (let i = activeToday ? 0 : 1; i < 120; i++) {
    const d = new Date(today.getTime() - i * 86400000)
    if ((counts.get(dayKey(d)) ?? 0) > 0) streak++
    else break
  }

  const weekdays = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"]
  const week = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(today.getTime() - (6 - idx) * 86400000)
    const key = dayKey(d)
    const weekday = new Date(`${key}T12:00:00Z`).getUTCDay()
    return { date: key, label: weekdays[weekday], active: (counts.get(key) ?? 0) > 0, count: counts.get(key) ?? 0 }
  })

  return {
    total: total.count ?? 0,
    dueNow: (dueNow.count ?? 0) + Math.min(newCount.count ?? 0, 20),
    newCount: newCount.count ?? 0,
    mastered: mastered.count ?? 0,
    hard: hard.count ?? 0,
    streak,
    activeToday,
    week,
  }
}

/** Các từ (đã chuẩn hoá) user đã có trong sổ của một ngôn ngữ — để đánh dấu "đã có". */
export const getKnownTerms = cache(async (lang: Lang) => {
  await getUser()
  const supabase = await createClient()
  const known = new Set<string>()
  // API trả tối đa 1000 dòng mỗi lần nên đọc theo trang
  const PAGE = 1000
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("words")
      .select("term")
      .eq("language", lang)
      .order("id")
      .range(from, from + PAGE - 1)
    if (error) throw error
    for (const w of data ?? []) known.add(normalize(w.term as string))
    if (!data || data.length < PAGE) break
  }
  return known
})
