"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { getBrowserSupabaseClient } from "@/lib/supabase/client";
import { onlineFeaturesEnabled } from "@/lib/feature-flags";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState(
    onlineFeaturesEnabled ? "Finishing login…" : "Online features are disabled.",
  );

  useEffect(() => {
    const client = getBrowserSupabaseClient();
    if (!client) return;
    const code = new URLSearchParams(window.location.search).get("code");
    void (code ? client.auth.exchangeCodeForSession(code) : client.auth.getSession()).then(
      ({ error }) => {
        if (error) setMessage(error.message);
        else router.replace("/stats");
      },
    );
  }, [router]);

  return <div role="status">{message}</div>;
}
