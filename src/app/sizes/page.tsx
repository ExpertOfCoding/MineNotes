"use client";

import { useRef, useState } from "react";
import MinecraftBook, {
  BookHandle,
  BookSize,
} from "@/components/MinecraftBook";

const SIZE_LABELS: { size: BookSize; label: string }[] = [
  { size: "small", label: "Küçük (Small)" },
  { size: "medium", label: "Orta (Medium)" },
  { size: "large", label: "Büyük (Large)" },
];

export default function SizesPage() {
  const refs = {
    small: useRef<BookHandle>(null),
    medium: useRef<BookHandle>(null),
    large: useRef<BookHandle>(null),
  };

  const [selectedSize, setSelectedSize] = useState<BookSize>("medium");
  const [info, setInfo] = useState<string>("");

  const readData = (size: BookSize) => {
    const h = refs[size].current;
    if (!h) return;
    const used = h.pages.filter((p) => p.trim().length > 0).length;
    setInfo(
      `[${size.toUpperCase()}] Sayfa ${h.currentPage + 1}/${h.pageLimit} • ${used} dolu sayfa • ${h.isSigned ? "İmzalı" : "İmzasız"}`,
    );
  };

  return (
    <main
      className="min-h-screen flex flex-col items-center gap-8 py-12"
      style={{ background: "#1a1a1a", fontFamily: "'Minecraftia', monospace" }}
    >
      <h1
        className="text-white text-center"
        style={{ fontSize: 22, letterSpacing: 2, textShadow: "2px 2px 0 #000" }}
      >
        Kitap Boyutu Önizlemesi
      </h1>

      {/* Info bar */}
      {info && (
        <div
          className="px-6 py-2 rounded text-white text-center"
          style={{
            background: "#333",
            border: "2px solid #555",
            fontSize: 13,
            letterSpacing: 0.5,
          }}
        >
          {info}
        </div>
      )}

      {/* Three books side by side */}
      <div className="flex flex-wrap justify-center items-end gap-12">
        {SIZE_LABELS.map(({ size, label }) => (
          <div key={size} className="flex flex-col items-center gap-3">
            <span
              className="text-gray-400"
              style={{ fontSize: 13, letterSpacing: 1 }}
            >
              {label}
            </span>
            <MinecraftBook
              ref={refs[size]}
              size={size}
              autoFocus={size === "medium"}
              onChange={() => {}}
            />
            <button
              className="px-3 py-1 text-white rounded cursor-pointer"
              style={{
                background: "#444",
                border: "2px solid #666",
                fontSize: 12,
                fontFamily: "'Minecraftia', monospace",
              }}
              onClick={() => readData(size)}
            >
              Veriyi Oku
            </button>
          </div>
        ))}
      </div>

      <a
        href="/"
        className="text-gray-500 hover:text-white transition-colors"
        style={{ fontSize: 13 }}
      >
        ← Ana sayfaya dön
      </a>
    </main>
  );
}
