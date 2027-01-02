"use client";

import { useLayoutEffect, useRef, type ChangeEvent } from "react";
import {
  amountCaret,
  appendedSeparator,
  readFieldEdit,
} from "@/lib/numberEdit";
import { useNumberFormat } from "./useNumberFormat";

export function useNumberEdit(value: string, literal = false) {
  const { formatEdit, decimal, normalizePaste } = useNumberFormat();
  const formatted = literal ? null : formatEdit(value);
  const display = formatted ?? value;
  const ref = useRef<HTMLInputElement>(null);
  const selection = useRef<{ start: number; end: number } | null>(null);
  const pending = useRef<number | null>(null);

  useLayoutEffect(() => {
    const field = ref.current;
    if (!field) return;
    const capture = () => {
      const { selectionStart: start, selectionEnd: end } = field;
      selection.current =
        start !== null && end !== null ? { start, end } : null;
    };
    field.addEventListener("beforeinput", capture);
    field.addEventListener("paste", capture);
    return () => {
      field.removeEventListener("beforeinput", capture);
      field.removeEventListener("paste", capture);
    };
  }, []);

  function placeCursor(field: HTMLInputElement, offset: number) {
    const pos = formatted ? amountCaret(display, offset, decimal) : offset;
    field.setSelectionRange(pos, pos);
  }

  useLayoutEffect(() => {
    if (pending.current === null || !ref.current) return;
    placeCursor(ref.current, pending.current);
    pending.current = null;
  });

  function restoreCaret(offset: number, unchanged: boolean) {
    if (!unchanged || !ref.current) {
      pending.current = offset;
      return;
    }
    ref.current.value = display;
    placeCursor(ref.current, offset);
  }

  function readEdit(
    event: ChangeEvent<HTMLInputElement>,
    protectDecimal = false,
  ) {
    const field = event.target;
    const text = field.value;
    const cursor = field.selectionStart ?? text.length;
    const { data: inserted, inputType = "" } = event.nativeEvent as InputEvent;
    const data =
      inserted || appendedSeparator(inputType, display, text, cursor);
    const range = selection.current;
    selection.current = null;
    const bulk =
      inputType === "insertFromPaste" ||
      inputType === "insertFromDrop" ||
      (data?.length ?? 0) > 1 ||
      (!data && !inputType.startsWith("delete"));
    const replaced =
      cursor === text.length &&
      (display === "" ||
        (range?.start === 0 && range.end === display.length) ||
        data === text);
    if (replaced) {
      const raw = bulk ? normalizePaste(text) : text;
      return { raw, cursor: raw.length, bulk, uncertain: false };
    }
    if (protectDecimal) {
      const raw = normalizePaste(text);
      return {
        raw,
        cursor: Math.max(0, cursor + raw.length - text.length),
        bulk,
        uncertain: false,
        retainedDecimal: true,
      };
    }
    if (!formatted) return { raw: text, cursor, bulk, uncertain: false };
    const edit = readFieldEdit({
      value,
      display,
      decimal,
      text,
      cursor,
      data,
      selection: range,
      inputType,
    });
    if (!edit) return { raw: text, cursor, bulk: true, uncertain: true };
    return { ...edit, bulk };
  }

  return { ref, display, readEdit, restoreCaret };
}
