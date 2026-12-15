import { ImageResponse } from "next/og"

/** Biểu tượng app (dùng cho favicon, icon iPhone, icon PWA). */
export function renderAppIcon(size: number, { maskable = false } = {}) {
  const inner = maskable ? size * 0.62 : size * 0.72
  const radius = maskable ? 0 : size * 0.22
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #7c3aed 0%, #db2777 62%, #f59e0b 100%)",
          borderRadius: radius,
        }}
      >
        <svg width={inner} height={inner} viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 4v12.5a3.5 3.5 0 0 0 3.5 3.5H19" />
          <path d="M14.5 4.5 16 8l3.5 1.5L16 11l-1.5 3.5L13 11 9.5 9.5 13 8z" fill="white" stroke="none" />
        </svg>
      </div>
    ),
    { width: size, height: size }
  )
}
