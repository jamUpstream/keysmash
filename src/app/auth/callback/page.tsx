"use client";

import { useEffect, useState } from "react";

import { getBrowserSupabaseClient } from "@/lib/supabase/client";
import { onlineFeaturesEnabled } from "@/lib/feature-flags";

export default function AuthCallbackPage() {
  const [message, setMessage] = useState(
    onlineFeaturesEnabled ? "Finishing login…" : "Online features are disabled.",
  );

  useEffect(() => {
    const client = getBrowserSupabaseClient();
    if (!client) return;
    const code = new URLSearchParams(window.location.search).get("code");
    void (code ? client.auth.exchangeCodeForSession(code) : client.auth.getSession()).then(
      ({ data, error }) => {
        if (error) setMessage(error.message);
        else if (!data.session) setMessage("Login did not create a session. Please try again.");
        else window.location.replace("/stats");
      },
    );
  }, []);

  return <div role="status">{message}</div>;
}
