import ReactMarkdown, { type Components } from "react-markdown"
import remarkGfm from "remark-gfm"

import { cn } from "@/lib/utils"

const COMPONENTS: Components = {
  h1: ({ children }) => <h2 className="font-display mt-8 mb-3 text-2xl font-semibold tracking-tight first:mt-0">{children}</h2>,
  h2: ({ children }) => (
    <h2 className="font-display mt-9 mb-3 border-b pb-2 text-xl font-semibold tracking-tight first:mt-0 sm:text-2xl">{children}</h2>
  ),
  h3: ({ children }) => <h3 className="mt-6 mb-2 text-lg font-semibold">{children}</h3>,
  h4: ({ children }) => <h4 className="mt-4 mb-2 font-semibold">{children}</h4>,
  p: ({ children }) => <p className="my-3 leading-7">{children}</p>,
  ul: ({ children }) => <ul className="my-3 list-disc space-y-1.5 pl-6 leading-7 marker:text-violet-500">{children}</ul>,
  ol: ({ children }) => <ol className="my-3 list-decimal space-y-1.5 pl-6 leading-7 marker:text-violet-500">{children}</ol>,
  li: ({ children }) => <li className="pl-1">{children}</li>,
  strong: ({ children }) => <strong className="text-foreground font-semibold">{children}</strong>,
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noreferrer noopener" className="text-primary underline underline-offset-2">
      {children}
    </a>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-3 rounded-r-xl border-l-4 border-violet-400 bg-violet-500/6 px-4 py-1 [&>p]:my-2">{children}</blockquote>
  ),
  hr: () => <hr className="my-6" />,
  code: ({ children, className }) =>
    className ? (
      <code className={cn("font-mono text-sm", className)}>{children}</code>
    ) : (
      <code className="bg-muted rounded px-1.5 py-0.5 font-mono text-[0.9em]">{children}</code>
    ),
  pre: ({ children }) => <pre className="bg-muted my-3 overflow-x-auto rounded-xl p-4 text-sm leading-6">{children}</pre>,
  table: ({ children }) => (
    <div className="my-4 overflow-x-auto rounded-xl border">
      <table className="w-full border-collapse text-sm">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-muted/60">{children}</thead>,
  th: ({ children }) => <th className="border-b px-3 py-2 text-left font-semibold">{children}</th>,
  td: ({ children }) => <td className="border-b px-3 py-2 align-top [tr:last-child>&]:border-b-0">{children}</td>,
}

/** Hiển thị Markdown do Giáo viên AI viết (không cho HTML thô). */
export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn("text-[15px] break-words sm:text-base", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={COMPONENTS}>
        {children}
      </ReactMarkdown>
    </div>
  )
}
