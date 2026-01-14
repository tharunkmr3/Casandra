"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function SettingsPage() {
  const router = useRouter();

  useEffect(() => {
    // Settings is now handled via modal, redirect to home
    router.replace("/home");
  }, [router]);

  return null;
}
