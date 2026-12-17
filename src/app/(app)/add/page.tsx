import type { Metadata } from "next"

import { Importer } from "@/components/add/importer"
import { LangSync } from "@/components/layout/lang-switch"
import { AuroraText } from "@/components/ui/aurora-text"
import { BlurFade } from "@/components/ui/blur-fade"
import { getFolders, getLang } from "@/lib/data"
import { getChapter, getTeacherDocument } from "@/lib/teacher/data"

export const metadata: Metadata = { title: "Thêm từ mới" }

export default async function AddPage({ searchParams }: PageProps<"/add">) {
  const [{ folder, mode, chapter: chapterId }, cookieLang] = await Promise.all([searchParams, getLang()])

  // "Thêm từ khoá chương này vào sổ" từ Giáo viên AI: lọc từ khoá ngay trên nội dung chương
  const chapterRow = typeof chapterId === "string" ? await getChapter(chapterId) : null
  const doc = chapterRow ? await getTeacherDocument(chapterRow.document_id) : null
  const chapter =
    chapterRow && doc ? { id: chapterRow.id, title: chapterRow.title, documentTitle: doc.document.title } : null
  const docLang = doc?.document.doc_language
  const lang = chapter && (docLang === "en" || docLang === "zh") ? docLang : cookieLang

  const folders = await getFolders(lang)
  const defaultFolderId = typeof folder === "string" && folders.some((f) => f.id === folder) ? folder : null
  const defaultMode = mode === "file" || chapter ? "file" : "paste"

  return (
    <div className="space-y-5 sm:space-y-8">
      {lang !== cookieLang && <LangSync lang={lang} />}
      <BlurFade>
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-5xl">
          Thêm từ, để{" "}
          <AuroraText colors={["#8b5cf6", "#ec4899", "#f59e0b", "#8b5cf6"]} className="italic">
            AI lo phần còn lại
          </AuroraText>
        </h1>
        {lang === "zh" ? (
          <p className="text-muted-foreground mt-2 max-w-2xl text-sm sm:text-base">
            Dán bảng từ <b className="text-foreground">tiếng Trung</b> hoặc tải đề thi, tài liệu lên để lọc từ khoá. MDUC04 tự điền pinyin, Hán Việt, nghĩa, ví dụ
            <span className="hidden sm:inline">, cấp HSK, lượng từ, từ liên quan và cụm từ thường gặp</span>. Bạn xem lại rồi mới lưu.
          </p>
        ) : (
          <p className="text-muted-foreground mt-2 max-w-2xl text-sm sm:text-base">
            Dán bảng từ <b className="text-foreground">tiếng Anh</b> hoặc tải đề thi, tài liệu lên để lọc từ khoá. MDUC04 tự điền loại từ, phiên âm, nghĩa, ví dụ
            <span className="hidden sm:inline">, họ từ, đồng/trái nghĩa và collocation</span>. Bạn xem lại rồi mới lưu.
          </p>
        )}
      </BlurFade>
      <Importer
        key={`${lang}|${defaultFolderId}|${defaultMode}|${chapter?.id ?? ""}`}
        folders={folders}
        defaultFolderId={defaultFolderId}
        lang={lang}
        defaultMode={defaultMode}
        chapter={chapter}
      />
    </div>
  )
}
