import type { CSSProperties } from "react";

/** Portal ro'yxatini karta va ekranning ko'rinadigan qismi ichida joylashtiradi. */
export function chegaralanganRoyxatStili(
  trigger: DOMRect,
  boundary: HTMLElement,
  width: number,
  preferredHeight: number,
  heightLimit: number,
): CSSProperties {
  const gap = 8;
  const padding = 12;
  const card = boundary.getBoundingClientRect();
  const viewport = window.visualViewport;
  const viewportTop = viewport?.offsetTop ?? 0;
  const viewportLeft = viewport?.offsetLeft ?? 0;
  const topEdge = Math.max(viewportTop + padding, card.top + gap);
  const bottomEdge = Math.min(viewportTop + (viewport?.height ?? window.innerHeight) - padding, card.bottom - gap);
  const leftEdge = Math.max(viewportLeft + padding, card.left + gap);
  const rightEdge = Math.min(viewportLeft + (viewport?.width ?? window.innerWidth) - padding, card.right - gap);
  const menuWidth = Math.max(0, Math.min(width, rightEdge - leftEdge));
  const below = bottomEdge - trigger.bottom - gap;
  const above = trigger.top - gap - topEdge;
  const opensUp = below < preferredHeight && above > below;
  const maxHeight = Math.max(0, Math.min(heightLimit, opensUp ? above : below));

  return {
    position: "fixed",
    left: Math.min(Math.max(leftEdge, trigger.left), rightEdge - menuWidth),
    top: opensUp ? undefined : trigger.bottom + gap,
    bottom: opensUp ? window.innerHeight - trigger.top + gap : undefined,
    width: menuWidth,
    minWidth: 0,
    maxHeight,
    visibility: !menuWidth || !maxHeight || trigger.bottom <= topEdge || trigger.top >= bottomEdge ? "hidden" : undefined,
  };
}
