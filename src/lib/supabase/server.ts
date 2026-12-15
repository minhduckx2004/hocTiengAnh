import "server-only"

import { createServerClient } from "@supabase/ssr"
import { io } from "next/cache"
import { cookies } from "next/headers"

export async function createClient() {
  const cookieStore = await cookies()
  // Supabase đọc Date.now() (kiểm tra hạn JWT) trước khi gọi mạng. Với partial prefetching,
  // cookies() có sẵn lúc prefetch nên phải báo cho Next rằng từ đây trở đi là dữ liệu theo request.
  await io()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Gọi từ Server Component (không ghi cookie được) — proxy.ts đã lo việc làm mới session.
          }
        },
      },
    }
  )
}
