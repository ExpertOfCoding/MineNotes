"use client";

import MinecraftBook from "@/components/MinecraftBook";

export default function Home() {
  return (
    <main
      className="min-h-screen flex items-center justify-center"
      style={{ background: "#1a1a1a" }}
    >
      <MinecraftBook size="medium" />
    </main>
  );
}
