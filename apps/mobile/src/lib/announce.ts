import { isValidElement } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

let region: HTMLElement | null = null;

/** A visually hidden polite live region, created once, that screen readers watch on the web. */
function webRegion(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  if (region && document.body.contains(region)) return region;
  region = document.createElement('div');
  region.setAttribute('aria-live', 'polite');
  region.setAttribute('aria-atomic', 'true');
  region.setAttribute('data-testid', 'a11y-announcer');
  Object.assign(region.style, {
    position: 'absolute',
    width: '1px',
    height: '1px',
    margin: '-1px',
    padding: '0',
    overflow: 'hidden',
    clip: 'rect(0 0 0 0)',
    whiteSpace: 'nowrap',
    border: '0',
  });
  document.body.appendChild(region);
  return region;
}

/**
 * Tells screen-reader users about the result of something they did (saved, synced, failed) without moving focus:
 * TalkBack via `announceForAccessibility`, browsers via an aria-live region.
 */
export function announce(message: string): void {
  const text = message.trim();
  if (!text) return;
  if (Platform.OS === 'web') {
    const el = webRegion();
    if (!el) return;
    // Clear first so repeating the same message is announced again.
    el.textContent = '';
    setTimeout(() => {
      el.textContent = text;
    }, 50);
    return;
  }
  AccessibilityInfo.announceForAccessibility(text);
}

/** Plain text of React children (strings, numbers and the text inside elements), for announcing a message. */
export function textOf(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).filter(Boolean).join(' ');
  if (isValidElement<{ children?: unknown }>(node)) return textOf(node.props.children);
  return '';
}
