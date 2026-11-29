"use client";

import { useEffect, useState } from "react";

import { getBrowserSupabaseClient } from "@/lib/supabase/client";
import { onlineFeaturesEnabled } from "@/lib/feature-flags";

export default function AuthCallbackPage() {
  const [message, setMessage] = useState(
    onlineFeaturesEnabled ? "Finishing login…" : "Online features are disabled.",
  );

  useEffect(() => {
    const url = new URL(window.location.href);
    const hash = new URLSearchParams(url.hash.slice(1));
    const callbackError =
      url.searchParams.get("error_description") ??
      url.searchParams.get("error") ??
      hash.get("error_description") ??
      hash.get("error");
    if (callbackError) {
      const timeout = window.setTimeout(() => setMessage(callbackError), 0);
      return () => window.clearTimeout(timeout);
    }
    const client = getBrowserSupabaseClient();
    if (!client) return;
    void client.auth.getSession().then(
      ({ data, error }) => {
        if (error) setMessage(error.message);
        else if (!data.session) setMessage("No login session was returned. Restart sign-in from the Login button.");
        else window.location.replace("/stats");
      },
    );
  }, []);

  return <div role="status">{message}</div>;
}
