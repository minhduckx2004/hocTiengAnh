import { ArrowLeftRight, BookText, Lightbulb, Link2, MessageSquareQuote, Network, NotebookPen } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { exampleText, termFont } from "@/lib/lang"
import type { WordContent } from "@/lib/types"
import { cn } from "@/lib/utils"

import { Highlight } from "./highlight"
import { PosBadge } from "./pos-badge"
import { Pronunciation } from "./pronunciation"

function Section({
  icon: Icon,
  title,
  children,
  className,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn("space-y-3", className)}>
      <h3 className="text-muted-foreground flex items-center gap-2 text-xs font-semibold tracking-wider uppercase">
        <Icon className="size-3.5" /> {title}
      </h3>
      {children}
    </section>
  )
}

export function WordHeader({ word, size = "lg" }: { word: WordContent; size?: "md" | "lg" }) {
  const zh = word.language === "zh"
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <PosBadge pos={word.part_of_speech} />
        {word.cefr && !zh && (
          <Badge variant="outline" className="h-6 rounded-full font-mono text-[11px]">
            {word.cefr}
          </Badge>
        )}
        {zh && word.hsk && (
          <Badge variant="outline" className="h-6 rounded-full font-mono text-[11px]">
            HSK {word.hsk}
          </Badge>
        )}
        {zh && word.measure_word && (
          <Badge variant="secondary" className="h-6 rounded-full text-[11px]" title="Lượng từ">
            Lượng từ: <span className="font-han">{word.measure_word}</span>
          </Badge>
        )}
      </div>
      <h2
        className={cn(
          termFont(word.language),
          "mt-3 font-semibold tracking-tight break-words",
          size === "lg" ? "text-5xl" : "text-3xl",
          zh && (size === "lg" ? "text-6xl tracking-normal" : "text-4xl tracking-normal")
        )}
      >
        {word.term}
        {zh && word.traditional && word.traditional !== word.term && (
          <span className="text-muted-foreground ml-3 align-middle text-xl font-normal" title="Phồn thể">
            ({word.traditional})
          </span>
        )}
      </h2>
      <Pronunciation word={word} className="mt-3" />
      <p className="mt-5 text-2xl font-semibold">{word.meaning_vi}</p>
      {word.definition_en && <p className="text-muted-foreground mt-1.5 leading-relaxed">{word.definition_en}</p>}
    </div>
  )
}

export function WordBody({ word, personalNote }: { word: WordContent; personalNote?: string }) {
  const zh = word.language === "zh"
  return (
    <div className="space-y-7">
      {word.usage_note && (
        <div className="flex gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/8 p-4 text-sm">
          <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <p>{word.usage_note}</p>
        </div>
      )}

      {word.examples.length > 0 && (
        <Section icon={MessageSquareQuote} title="Ví dụ">
          <ul className="space-y-3">
            {word.examples.map((ex, i) => (
              <li key={i} className="border-primary/40 border-l-2 pl-4">
                <p className={cn("leading-relaxed", zh && "font-han text-lg")}>
                  <Highlight text={exampleText(ex)} term={word.term} />
                </p>
                {zh && ex.pinyin && <p className="pinyin text-foreground/70 mt-0.5 text-sm">{ex.pinyin}</p>}
                <p className="text-muted-foreground mt-0.5 text-sm">{ex.vi}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {word.collocations.length > 0 && (
        <Section icon={Link2} title={zh ? "Cụm từ thường gặp" : "Collocation"}>
          <div className="grid gap-2 sm:grid-cols-2">
            {word.collocations.map((c, i) => (
              <div key={i} className="bg-muted/50 rounded-xl px-3.5 py-2.5">
                <p className={cn("font-medium", zh && "font-han text-base")}>{c.phrase}</p>
                {zh && c.pinyin && <p className="pinyin text-muted-foreground text-xs">{c.pinyin}</p>}
                <p className="text-muted-foreground text-sm">{c.meaning_vi}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {word.word_family.length > 0 && (
        <Section icon={Network} title={zh ? "Từ liên quan" : "Họ từ"}>
          <div className="overflow-hidden rounded-xl border">
            <table className="w-full text-sm">
              <tbody>
                {word.word_family.map((f, i) => (
                  <tr key={i} className="border-b last:border-0">
                    <td className="px-3.5 py-2.5 font-medium">
                      <span className={cn(zh && "font-han text-base")}>{f.word}</span>
                      {zh && f.pinyin && <span className="pinyin text-muted-foreground block text-xs font-normal">{f.pinyin}</span>}
                    </td>
                    <td className="px-2 py-2.5">
                      <PosBadge pos={f.pos} short className="h-5 px-2 text-[11px]" />
                    </td>
                    <td className="text-muted-foreground px-3.5 py-2.5">{f.meaning_vi}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}

      {(word.synonyms.length > 0 || word.antonyms.length > 0) && (
        <Section icon={ArrowLeftRight} title="Đồng nghĩa · Trái nghĩa">
          <div className="space-y-2.5">
            {word.synonyms.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-muted-foreground mr-1 w-20 text-xs">Đồng nghĩa</span>
                {word.synonyms.map((s) => (
                  <span key={s} className={cn("rounded-full bg-emerald-500/12 px-2.5 py-1 text-sm text-emerald-800 ring-1 ring-emerald-500/20 ring-inset dark:text-emerald-200", zh && "font-han")}>
                    = {s}
                  </span>
                ))}
              </div>
            )}
            {word.antonyms.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-muted-foreground mr-1 w-20 text-xs">Trái nghĩa</span>
                {word.antonyms.map((s) => (
                  <span key={s} className={cn("rounded-full bg-rose-500/12 px-2.5 py-1 text-sm text-rose-800 ring-1 ring-rose-500/20 ring-inset dark:text-rose-200", zh && "font-han")}>
                    ≠ {s}
                  </span>
                ))}
              </div>
            )}
          </div>
        </Section>
      )}

      {personalNote && (
        <Section icon={NotebookPen} title="Ghi chú của bạn">
          <p className="bg-muted/50 rounded-xl p-3.5 text-sm whitespace-pre-wrap">{personalNote}</p>
        </Section>
      )}

      {!word.examples.length && !word.collocations.length && !word.word_family.length && (
        <Section icon={BookText} title="Chi tiết">
          <p className="text-muted-foreground text-sm">Chưa có thông tin chi tiết cho từ này.</p>
        </Section>
      )}
    </div>
  )
}
