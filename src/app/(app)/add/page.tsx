import type { Metadata } from "next"

import { Importer } from "@/components/add/importer"
import { AuroraText } from "@/components/ui/aurora-text"
import { BlurFade } from "@/components/ui/blur-fade"
import { getFolders, getLang } from "@/lib/data"

export const metadata: Metadata = { title: "Thêm từ mới" }

export default async function AddPage({ searchParams }: PageProps<"/add">) {
  const [{ folder, mode }, folders, lang] = await Promise.all([searchParams, getFolders(), getLang()])
  const defaultFolderId = typeof folder === "string" && folders.some((f) => f.id === folder) ? folder : null
  const defaultMode = mode === "file" ? "file" : "paste"

  return (
    <div className="space-y-5 sm:space-y-8">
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
        key={`${lang}|${defaultFolderId}|${defaultMode}`}
        folders={folders}
        defaultFolderId={defaultFolderId}
        lang={lang}
        defaultMode={defaultMode}
      />
    </div>
  )
}
