"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { MAX_NAME_LENGTH } from "@/types";

export default function StartPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Pre-fill with Kakao nickname if available
  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        const nickname =
          user.user_metadata?.name ??
          user.user_metadata?.full_name ??
          user.user_metadata?.preferred_username ??
          "";
        if (nickname) {
          setName(nickname.slice(0, MAX_NAME_LENGTH));
        }
      }
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();

    if (!trimmed || trimmed.length > MAX_NAME_LENGTH) {
      setError(`이름은 1~${MAX_NAME_LENGTH}자 이내로 입력해주세요.`);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/albums", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ownerName: trimmed }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "앨범 생성에 실패했습니다.");
        return;
      }

      router.push(`/a/${data.album.code}`);
    } catch {
      setError("네트워크 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6">
      <h1 className="mb-2 text-2xl font-bold">올해의 12칸</h1>
      <p className="mb-8 text-sm text-gray-500">
        앨범에 표시할 이름을 알려주세요
      </p>

      <form onSubmit={handleSubmit} className="w-full max-w-xs space-y-4">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="이름 (최대 8자)"
          maxLength={MAX_NAME_LENGTH}
          className="w-full rounded-lg border border-gray-300 px-4 py-3 text-center text-lg focus:border-blue-500 focus:outline-none"
          autoFocus
        />

        {error && (
          <p className="text-center text-sm text-red-500">{error}</p>
        )}

        <button
          type="submit"
          disabled={loading || !name.trim()}
          className="w-full rounded-lg bg-blue-500 py-3 text-white font-medium disabled:opacity-50"
        >
          {loading ? "만드는 중..." : "내 앨범 만들기"}
        </button>
      </form>
    </main>
  );
}
