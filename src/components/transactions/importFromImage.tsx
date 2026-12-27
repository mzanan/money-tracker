"use client";

import {
  CameraIcon,
  ImageUpIcon,
  ReceiptTextIcon,
  SmartphoneIcon,
} from "lucide-react";

import type { ReactElement } from "react";

import type { ImageImportMode } from "@/lib/imageExtract";

import { PanelSettingsLink } from "./panelSettingsLink";
import { ApiKeyRequiredDialog } from "@/components/ui/apiKeyRequiredNotice";
import {
  Drawer,
  DrawerCloseButton,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { IconCircle } from "@/components/ui/iconCircle";
import { TappableRow } from "@/components/ui/tappableRow";
import { ImageExtractLoading } from "@/components/screenshot/imageExtractLoading";
import { ScreenshotImporter } from "@/components/screenshot/screenshotImporter";
import { useSettings } from "@/hooks/useSettings";

import { useImportFromImage, type MobileScan } from "./useImportFromImage";

type ScanOption = {
  mode: ImageImportMode | "gallery";
  label: string;
  hint: string;
  icon: typeof SmartphoneIcon;
};

const MOBILE_OPTIONS: ScanOption[] = [
  {
    mode: "receipt",
    label: "Take photo",
    hint: "Use your camera to scan a receipt",
    icon: CameraIcon,
  },
  {
    mode: "gallery",
    label: "Choose image",
    hint: "Select a receipt or a bank screenshot",
    icon: ImageUpIcon,
  },
];

const OPTIONS: ScanOption[] = [
  {
    mode: "screenshot",
    label: "Phone screenshot",
    hint: "Notification or bank alert capture",
    icon: SmartphoneIcon,
  },
  {
    mode: "receipt",
    label: "Receipt photo",
    hint: "AI reads the total and merchant",
    icon: ReceiptTextIcon,
  },
];

export function ImportFromImage({
  existingSources,
  trigger: renderTrigger,
  mobile,
}: {
  existingSources: string[];
} & (
  | { trigger: (busy: boolean) => ReactElement; mobile?: never }
  | { mobile: MobileScan; trigger?: never }
)) {
  const settings = useSettings();
  const {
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
  } = useImportFromImage(mobile);

  const trigger = renderTrigger?.(extracting);
  const options = mobile && !galleryFile ? MOBILE_OPTIONS : OPTIONS;

  if (!settings.hasAiKey && trigger) {
    return <ApiKeyRequiredDialog feature="Image import" trigger={trigger} />;
  }

  const reviewing = extracting || payload !== null;
  const reviewTitle =
    (payload?.mode ?? extractingMode) === "receipt"
      ? "Import from receipt"
      : "Import from screenshot";
  const menuTitle = galleryFile
    ? "What’s in the image?"
    : mobile
      ? "Scan"
      : "Import from image";

  return (
    <>
      <Drawer
        size={reviewing ? "lg" : "sm"}
        open={menuOpen || reviewing}
        onOpenChange={reviewing ? handleReviewOpenChange : setMenuOpen}
      >
        {trigger && <DrawerTrigger render={trigger} />}
        <DrawerContent>
          <DrawerCloseButton
            className={reviewing ? "inline-flex" : undefined}
          />
          <DrawerHeader className={reviewing ? undefined : "pb-2"}>
            <DrawerTitle>{reviewing ? reviewTitle : menuTitle}</DrawerTitle>
            <DrawerDescription className="sr-only">
              {reviewing
                ? "Review the extracted amounts before saving."
                : "Choose how to import a transaction from an image."}
            </DrawerDescription>
          </DrawerHeader>
          {reviewing ? (
            <div className="grid gap-4 overflow-y-auto px-4 pb-8">
              {extracting && (
                <ImageExtractLoading
                  mode={extractingMode}
                  onCancel={cancelExtract}
                />
              )}
              {!extracting && payload && (
                <ScreenshotImporter
                  mode={payload.mode}
                  initialItems={payload.items}
                  initialIgnored={payload.ignored}
                  initialCandidates={payload.candidates}
                  existingSources={existingSources}
                  onDone={() => setPayload(null)}
                />
              )}
            </div>
          ) : (
            <div className="grid gap-1 overflow-y-auto px-4 pb-8">
              {!settings.hasAiKey && (
                <p className="text-muted-foreground px-3 py-2 text-sm">
                  Scan needs your AI key.{" "}
                  <PanelSettingsLink section="assistant">
                    Add it in Settings
                  </PanelSettingsLink>
                </p>
              )}
              {options.map((option) => (
                <TappableRow
                  key={option.mode}
                  type="button"
                  disabled={!settings.hasAiKey}
                  className="disabled:opacity-50"
                  onClick={() => pickMode(option.mode)}
                >
                  <IconCircle tone="neutral">
                    <option.icon className="size-4" />
                  </IconCircle>
                  <span>
                    <span className="block text-sm font-medium">
                      {option.label}
                    </span>
                    <span className="text-muted-foreground block text-xs">
                      {option.hint}
                    </span>
                  </span>
                </TappableRow>
              ))}
            </div>
          )}
        </DrawerContent>
      </Drawer>

      <input
        disabled={!settings.hasAiKey}
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleFileChange}
        className="hidden"
      />
    </>
  );
}
