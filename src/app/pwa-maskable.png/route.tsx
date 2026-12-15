import { renderAppIcon } from "@/lib/icon-image"

export function GET() {
  return renderAppIcon(512, { maskable: true })
}
