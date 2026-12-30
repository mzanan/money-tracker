"use client";

import { ReceiptTextIcon, SmartphoneIcon } from "lucide-react";

import type { ReactElement } from "react";

import type { ImageImportMode } from "@/lib/imageExtract";

import { Button } from "@/components/ui/button";
import {
  ApiKeyRequiredNotice,
  ApiKeyRequiredDialog,
} from "@/components/ui/apiKeyRequiredNotice";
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

import { useImportFromImage } from "./useImportFromImage";

const OPTIONS: Array<{
  mode: ImageImportMode;
  label: string;
  hint: string;
  icon: typeof SmartphoneIcon;
}> = [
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
}: {
  existingSources: string[];
  trigger: (busy: boolean) => ReactElement;
}) {
  const settings = useSettings();
  const {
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
  } = useImportFromImage();

  const trigger = renderTrigger(extracting);

  if (!settings.hasAiKey) {
    return <ApiKeyRequiredDialog feature="Image import" trigger={trigger} />;
  }

  return (
    <>
      <Drawer open={menuOpen} onOpenChange={setMenuOpen}>
        <DrawerTrigger render={trigger} />
        <DrawerContent>
          <DrawerCloseButton />
          <DrawerHeader className="pb-2">
            <DrawerTitle>Import from image</DrawerTitle>
            <DrawerDescription className="sr-only">
              Choose how to import a transaction from an image.
            </DrawerDescription>
          </DrawerHeader>
          <div className="grid gap-1 px-4 pb-8">
            <ImageModes pickMode={pickMode} />
          </div>
        </DrawerContent>
      </Drawer>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleFileChange}
        className="hidden"
      />

      <Drawer
        size="lg"
        open={extracting || payload !== null}
        onOpenChange={handleReviewOpenChange}
      >
        <DrawerContent>
          <DrawerCloseButton className="inline-flex" />
          <DrawerHeader>
            <DrawerTitle>
              {(payload?.mode ?? extractingMode) === "receipt"
                ? "Import from receipt"
                : "Import from screenshot"}
            </DrawerTitle>
            <DrawerDescription className="sr-only">
              Review the extracted amounts before saving.
            </DrawerDescription>
          </DrawerHeader>
          <div className="grid gap-4 overflow-y-auto px-4 pb-8">
            <ImageReview
              {...{
                extracting,
                extractingMode,
                cancelExtract,
                payload,
                existingSources,
              }}
              onDone={() => setPayload(null)}
            />
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}

type ImageState = ReturnType<typeof useImportFromImage>;
function ImageModes({ pickMode }: Pick<ImageState, "pickMode">) {
  return (
    <>
      {OPTIONS.map((option) => (
        <TappableRow
          key={option.mode}
          type="button"
          onClick={() => pickMode(option.mode)}
        >
          <IconCircle tone="neutral">
            <option.icon className="size-4" />
          </IconCircle>
          <span>
            <span className="block text-sm font-medium">{option.label}</span>
            <span className="text-muted-foreground block text-xs">
              {option.hint}
            </span>
          </span>
        </TappableRow>
      ))}
    </>
  );
}
function ImageReview({
  extracting,
  extractingMode,
  cancelExtract,
  payload,
  existingSources,
  onDone,
  onCancel,
}: Pick<
  ImageState,
  "extracting" | "extractingMode" | "cancelExtract" | "payload"
> & { existingSources: string[]; onDone: () => void; onCancel?: () => void }) {
  return (
    <>
      {extracting && (
        <ImageExtractLoading mode={extractingMode} onCancel={cancelExtract} />
      )}
      {!extracting && payload && (
        <ScreenshotImporter
          mode={payload.mode}
          initialItems={payload.items}
          initialIgnored={payload.ignored}
          initialCandidates={payload.candidates}
          existingSources={existingSources}
          onDone={onDone}
          onCancel={onCancel}
        />
      )}
    </>
  );
}
export function ImageImportStep({
  existingSources,
  onBack,
  onDone,
}: {
  existingSources: string[];
  onBack: () => void;
  onDone: () => void;
}) {
  const settings = useSettings();
  const state = useImportFromImage();
  const { fileInputRef, handleFileChange, extracting, payload, pickMode } =
    state;
  return (
    <div className="grid gap-4 pb-8">
      <Button
        type="button"
        className="justify-self-start"
        variant="ghost"
        onClick={() => {
          if (extracting) state.cancelExtract();
          onBack();
        }}
      >
        Back
      </Button>
      <h2 className="font-semibold">Import from image</h2>
      {!settings.hasAiKey ? (
        <ApiKeyRequiredNotice feature="Image import" />
      ) : extracting || payload ? (
        <ImageReview
          {...state}
          onCancel={onBack}
          existingSources={existingSources}
          onDone={onDone}
        />
      ) : (
        <ImageModes pickMode={pickMode} />
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  );
}
