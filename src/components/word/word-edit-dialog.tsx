"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { updateWord } from "@/lib/actions/words"
import { PARTS_OF_SPEECH, type Folder, type Word } from "@/lib/types"
import { posInfo } from "@/lib/ui"

const NONE = "__none__"

/** Danh sách cặp "tiếng Anh | tiếng Việt", mỗi dòng một mục. */
const toLines = (items: { a: string; b: string }[]) => items.map((i) => `${i.a} | ${i.b}`).join("\n")
const fromLines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.split("|").map((s) => s.trim()))
    .filter(([a]) => a)
    .map(([a, b = ""]) => ({ a, b }))

export function WordEditDialog({
  word,
  folders,
  open,
  onOpenChange,
}: {
  word: Word
  folders: Folder[]
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [pending, startTransition] = useTransition()
  const [form, setForm] = useState({
    term: word.term,
    meaning_vi: word.meaning_vi,
    part_of_speech: word.part_of_speech,
    ipa_uk: word.ipa_uk,
    ipa_us: word.ipa_us,
    definition_en: word.definition_en,
    usage_note: word.usage_note,
    personal_note: word.personal_note,
    folder_id: word.folder_id,
    tags: word.tags.join(", "),
    synonyms: word.synonyms.join(", "),
    antonyms: word.antonyms.join(", "),
    examples: toLines(word.examples.map((e) => ({ a: e.en, b: e.vi }))),
    collocations: toLines(word.collocations.map((c) => ({ a: c.phrase, b: c.meaning_vi }))),
  })
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }))
  const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean)

  function save() {
    startTransition(async () => {
      const res = await updateWord(word.id, {
        term: form.term,
        meaning_vi: form.meaning_vi,
        part_of_speech: form.part_of_speech,
        ipa_uk: form.ipa_uk,
        ipa_us: form.ipa_us,
        definition_en: form.definition_en,
        usage_note: form.usage_note,
        personal_note: form.personal_note,
        folder_id: form.folder_id,
        tags: list(form.tags),
        synonyms: list(form.synonyms),
        antonyms: list(form.antonyms),
        examples: fromLines(form.examples).map(({ a, b }) => ({ en: a, vi: b })),
        collocations: fromLines(form.collocations).map(({ a, b }) => ({ phrase: a, meaning_vi: b })),
      })
      if (!res.ok) return void toast.error(res.error)
      toast.success("Đã lưu thay đổi")
      onOpenChange(false)
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="p-6 pb-4">
          <DialogTitle>Sửa từ “{word.term}”</DialogTitle>
          <DialogDescription>Danh sách: mỗi dòng một mục, tiếng Anh và tiếng Việt cách nhau bằng dấu |</DialogDescription>
        </DialogHeader>
        <ScrollArea className="min-h-0 flex-1 px-6">
          <div className="grid gap-4 pb-2 sm:grid-cols-2">
            <Field label="Từ">
              <Input value={form.term} onChange={(e) => set("term", e.target.value)} />
            </Field>
            <Field label="Loại từ">
              <Select value={form.part_of_speech} onValueChange={(v) => set("part_of_speech", v)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PARTS_OF_SPEECH.map((p) => (
                    <SelectItem key={p} value={p}>
                      {posInfo(p).vi}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Nghĩa tiếng Việt" className="sm:col-span-2">
              <Input value={form.meaning_vi} onChange={(e) => set("meaning_vi", e.target.value)} />
            </Field>
            <Field label="Phiên âm UK">
              <Input className="ipa" value={form.ipa_uk} onChange={(e) => set("ipa_uk", e.target.value)} />
            </Field>
            <Field label="Phiên âm US">
              <Input className="ipa" value={form.ipa_us} onChange={(e) => set("ipa_us", e.target.value)} />
            </Field>
            <Field label="Định nghĩa tiếng Anh" className="sm:col-span-2">
              <Textarea rows={2} value={form.definition_en} onChange={(e) => set("definition_en", e.target.value)} />
            </Field>
            <Field label="Ví dụ (EN | VI)" className="sm:col-span-2">
              <Textarea rows={3} value={form.examples} onChange={(e) => set("examples", e.target.value)} />
            </Field>
            <Field label="Collocation (cụm | nghĩa)" className="sm:col-span-2">
              <Textarea rows={3} value={form.collocations} onChange={(e) => set("collocations", e.target.value)} />
            </Field>
            <Field label="Đồng nghĩa (cách nhau dấu phẩy)">
              <Input value={form.synonyms} onChange={(e) => set("synonyms", e.target.value)} />
            </Field>
            <Field label="Trái nghĩa">
              <Input value={form.antonyms} onChange={(e) => set("antonyms", e.target.value)} />
            </Field>
            <Field label="Ghi chú cách dùng" className="sm:col-span-2">
              <Textarea rows={2} value={form.usage_note} onChange={(e) => set("usage_note", e.target.value)} />
            </Field>
            <Field label="Ghi chú riêng của bạn" className="sm:col-span-2">
              <Textarea rows={2} value={form.personal_note} placeholder="VD: gặp trong bài Cambridge 18 Test 2" onChange={(e) => set("personal_note", e.target.value)} />
            </Field>
            <Field label="Folder">
              <Select value={form.folder_id ?? NONE} onValueChange={(v) => set("folder_id", v === NONE ? null : v)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Chưa phân loại</SelectItem>
                  {folders.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.emoji} {f.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Tag (cách nhau dấu phẩy)">
              <Input value={form.tags} placeholder="ielts, writing" onChange={(e) => set("tags", e.target.value)} />
            </Field>
          </div>
        </ScrollArea>
        <DialogFooter className="border-t p-4">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Huỷ
          </Button>
          <Button onClick={save} disabled={pending || !form.term.trim()}>
            {pending && <Spinner />} Lưu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  )
}
