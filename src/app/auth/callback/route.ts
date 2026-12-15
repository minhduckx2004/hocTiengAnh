import { NextResponse, type NextRequest } from "next/server"

import { createClient } from "@/lib/supabase/server"

/** Link xác nhận email trỏ về đây: đổi mã xác thực lấy session rồi vào trang chủ. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code")
  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(new URL("/", request.url))
  }
  return NextResponse.redirect(new URL("/login?error=confirm", request.url))
}
