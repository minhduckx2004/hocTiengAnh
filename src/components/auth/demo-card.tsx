"use client"

import { motion } from "motion/react"
import { useEffect, useState } from "react"

const DEMO = [
  { term: "serendipity", ipa: "/ˌser.ənˈdɪp.ə.ti/", pos: "danh từ", meaning: "sự tình cờ may mắn", example: "Meeting her was pure serendipity." },
  { term: "resilient", ipa: "/rɪˈzɪl.i.ənt/", pos: "tính từ", meaning: "kiên cường, mau phục hồi", example: "Children are often remarkably resilient." },
  { term: "take up", ipa: "/teɪk ʌp/", pos: "cụm động từ", meaning: "bắt đầu (một sở thích)", example: "She took up painting last year." },
]

/** Thẻ flashcard minh hoạ tự lật trên trang đăng nhập. */
export function DemoCard() {
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)

  useEffect(() => {
    const id = setInterval(() => {
      setFlipped((f) => {
        if (f) setIndex((i) => (i + 1) % DEMO.length)
        return !f
      })
    }, 2600)
    return () => clearInterval(id)
  }, [])

  const card = DEMO[index]

  return (
    <div className="relative h-64 w-full max-w-sm [perspective:1200px]">
      <motion.div
        className="relative size-full [transform-style:preserve-3d]"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ type: "spring", stiffness: 160, damping: 20 }}
      >
        <div className="backface-hidden absolute inset-0 flex flex-col items-center justify-center rounded-3xl border border-white/20 bg-white/12 p-8 text-white shadow-2xl backdrop-blur-xl">
          <span className="rounded-full bg-white/15 px-3 py-1 text-xs">{card.pos}</span>
          <p className="font-display mt-4 text-5xl font-semibold tracking-tight">{card.term}</p>
          <p className="ipa mt-3 text-lg text-white/75">{card.ipa}</p>
        </div>
        <div className="backface-hidden absolute inset-0 flex flex-col items-center justify-center rounded-3xl border border-white/20 bg-white/16 p-8 text-center text-white shadow-2xl backdrop-blur-xl [transform:rotateY(180deg)]">
          <p className="text-3xl font-semibold">{card.meaning}</p>
          <p className="mt-4 text-sm text-white/80 italic">“{card.example}”</p>
        </div>
      </motion.div>
    </div>
  )
}
