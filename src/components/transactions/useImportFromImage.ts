"use client";

import { useRef, useState, useTransition } from "react";
import type { Drawer as DrawerPrimitive } from "@base-ui/react/drawer";
import { toast } from "sonner";

import { useHistoryClose } from "@/hooks/useHistoryClose";
import { previewCandidatesAction } from "@/lib/actions/screenshotImport";
import type { DetectedTransaction } from "@/lib/ai/screenshotExtract";
import {
  requestImageExtraction,
  type CandidateMatch,
  type ImageImportMode,
} from "@/lib/imageExtract";
import { safeAction } from "@/lib/safeAction";

export interface ImageImportPayload {
  mode: ImageImportMode;
  items: DetectedTransaction[];
  ignored: number;
  candidates: Record<number, CandidateMatch[]>;
}

async function loadCandidatesFor(
  items: DetectedTransaction[],
): Promise<Record<number, CandidateMatch[]>> {
  if (items.length === 0) return {};
  const queries = items.map((item) => ({
    occurredOn: item.occurredOn,
    amount: item.amount,
    currency: item.currency.toUpperCase(),
    kind: item.kind,
  }));
  const result = await safeAction(() => previewCandidatesAction(queries));
  if (!result.ok || !result.data) return {};
  const map: Record<number, CandidateMatch[]> = {};
  for (const entry of result.data.candidates) {
    if (entry.matches.length > 0) map[entry.index] = entry.matches;
  }
  return map;
}

export interface MobileScan {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function useImportFromImage(mobile?: MobileScan) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const modeRef = useRef<ImageImportMode | "gallery">("screenshot");
  const abortRef = useRef<AbortController | null>(null);
  const [desktopOpen, setDesktopOpen] = useState(false);
  const [galleryFile, setGalleryFile] = useState<File | null>(null);
  const menuOpen = mobile?.open ?? desktopOpen;

  function setMenuOpen(open: boolean) {
    if (!open) setGalleryFile(null);
    if (mobile) mobile.onOpenChange(open);
    else setDesktopOpen(open);
  }
  const [payload, setPayload] = useState<ImageImportPayload | null>(null);
  const [extracting, startExtract] = useTransition();
  const [extractingMode, setExtractingMode] =
    useState<ImageImportMode>("screenshot");

  useHistoryClose(
    Boolean(mobile && (menuOpen || extracting || payload)),
    () => {
      if (galleryFile) {
        setGalleryFile(null);
        return true;
      }
      if (extracting) cancelExtract();
      setPayload(null);
      setMenuOpen(false);
    },
  );

  function pickMode(mode: ImageImportMode | "gallery") {
    if (galleryFile && mode !== "gallery") {
      extractFile(galleryFile, mode);
      return;
    }
    modeRef.current = mode;
    const input = fileInputRef.current;
    if (!input) return;
    if (mode === "receipt") {
      input.setAttribute("capture", "environment");
      if (mobile) input.accept = "image/*";
    } else {
      input.removeAttribute("capture");
      input.accept = "image/png,image/jpeg,image/webp";
    }
    input.click();
  }

  function cancelExtract() {
    abortRef.current?.abort();
  }

  const handleReviewOpenChange: NonNullable<
    DrawerPrimitive.Root.Props["onOpenChange"]
  > = (open, eventDetails) => {
    if (!open && eventDetails.reason !== "close-press") {
      eventDetails.cancel();
      return;
    }
    if (!open) {
      if (extracting) cancelExtract();
      setPayload(null);
    }
  };

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const mode = modeRef.current;
    if (mode === "gallery") setGalleryFile(file);
    else extractFile(file, mode);
  }

  function extractFile(file: File, mode: ImageImportMode) {
    setMenuOpen(false);
    setExtractingMode(mode);

    const controller = new AbortController();
    abortRef.current = controller;

    startExtract(async () => {
      const extract = await requestImageExtraction(
        file,
        mode,
        controller.signal,
      );
      if (!extract.ok) {
        if (!extract.aborted) toast.error(extract.error);
        return;
      }
      if (controller.signal.aborted) return;
      if (extract.items.length === 0) {
        toast.info(
          mode === "receipt"
            ? "No readable purchase found in that photo."
            : extract.ignored > 0
              ? `${extract.ignored} non-financial notification(s) skipped.`
              : "No financial notifications found in that screenshot.",
        );
        return;
      }
      const candidates = await loadCandidatesFor(extract.items);
      if (controller.signal.aborted) return;
      setPayload({
        mode,
        items: extract.items,
        ignored: extract.ignored,
        candidates,
      });
    });
  }

  return {
    galleryFile,
    fileInputRef,
    menuOpen,
    setMenuOpen,
    payload,
    setPayload,
    extracting,
    extractingMode,
    cancelExtract,
    handleReviewOpenChange,
    pickMode,
    handleFileChange,
  };
}
