"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getSetupStatus, isLoggedIn } from "@/lib/auth";

export default function RootPage() {
  const router = useRouter();

  useEffect(() => {
    async function redirect() {
      try {
        const status = await getSetupStatus();
        if (!status.is_complete) {
          router.replace("/setup");
        } else if (isLoggedIn()) {
          router.replace("/dashboard");
        } else {
          router.replace("/login");
        }
      } catch {
        router.replace("/login");
      }
    }
    redirect();
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0f1117]">
      <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}
