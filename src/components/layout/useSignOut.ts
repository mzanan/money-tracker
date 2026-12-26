"use client";

import { leaveSession, signedOut } from "@/lib/monthlyClient";

import { useConfirm } from "@/components/providers/confirmProvider";
import { authClient } from "@/lib/authClient";
import { resetAnalytics } from "@/lib/consent";

export function useSignOut() {
  const confirm = useConfirm();

  return async function signOut() {
    if (
      !(await confirm("Sign out? You will need to sign in again with Google."))
    )
      return;
    leaveSession();
    try {
      const result = await authClient.signOut();
      if (!result.error) signedOut();
    } finally {
      resetAnalytics();
      window.location.replace("/login");
    }
  };
}
