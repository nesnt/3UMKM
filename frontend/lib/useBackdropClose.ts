"use client";

import { useRef, type MouseEvent } from "react";

/**
 * Prevents modals/drawers from closing when the user presses mouse-down inside
 * the panel (e.g. highlighting text to copy) and releases outside on the backdrop.
 */
export function useBackdropClose(onClose: () => void, enabled = true) {
  const startedOnBackdropRef = useRef(false);

  const onBackdropMouseDown = (e: MouseEvent<HTMLElement>) => {
    startedOnBackdropRef.current = e.target === e.currentTarget;
  };

  const onBackdropClick = (e: MouseEvent<HTMLElement>) => {
    const startedOnBackdrop = startedOnBackdropRef.current;
    startedOnBackdropRef.current = false;
    if (enabled && startedOnBackdrop && e.target === e.currentTarget) {
      onClose();
    }
  };

  return { onBackdropMouseDown, onBackdropClick };
}

function isOutsideDialogRect(e: MouseEvent<HTMLDialogElement>): boolean {
  const rect = e.currentTarget.getBoundingClientRect();
  return (
    e.clientX < rect.left ||
    e.clientX > rect.right ||
    e.clientY < rect.top ||
    e.clientY > rect.bottom
  );
}

/**
 * Same drag-safe backdrop close guard for native <dialog> elements.
 */
export function useDialogBackdropClose(onClose: () => void, enabled = true) {
  const startedOutsideRef = useRef(false);

  const onDialogMouseDown = (e: MouseEvent<HTMLDialogElement>) => {
    startedOutsideRef.current = isOutsideDialogRect(e);
  };

  const onDialogClick = (e: MouseEvent<HTMLDialogElement>) => {
    const startedOutside = startedOutsideRef.current;
    startedOutsideRef.current = false;
    if (enabled && startedOutside && isOutsideDialogRect(e)) {
      onClose();
    }
  };

  return { onDialogMouseDown, onDialogClick };
}
