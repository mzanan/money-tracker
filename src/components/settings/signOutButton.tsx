"use client";

import { LogOutIcon } from "lucide-react";

import { useSignOut } from "@/components/layout/useSignOut";
import { Button } from "@/components/ui/button";

export function SignOutButton() {
  const handleSignOut = useSignOut();

  return (
    <Button variant="outline" className="w-fit" onClick={handleSignOut}>
      <LogOutIcon />
      Sign out
    </Button>
  );
}
