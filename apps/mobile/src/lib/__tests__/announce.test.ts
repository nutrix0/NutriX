import { createElement } from 'react';
import { AccessibilityInfo, Platform, Text } from 'react-native';
import { announce, textOf } from '../announce';

describe('announce', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('uses TalkBack announcements on Android', () => {
    const spy = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    announce('  Saved  ');
    expect(spy).toHaveBeenCalledWith('Saved');
  });

  it('ignores empty messages', () => {
    const spy = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    spy.mockClear();
    announce('   ');
    expect(spy).not.toHaveBeenCalled();
  });

  it('writes to one polite live region on the web', () => {
    jest.useFakeTimers();
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    const appended: { attrs: Record<string, string>; textContent: string; style: object }[] = [];
    const fakeDoc = {
      body: {
        contains: (el: unknown) => appended.includes(el as never),
        appendChild: (el: never) => appended.push(el),
      },
      createElement: () => {
        const attrs: Record<string, string> = {};
        return { attrs, textContent: '', style: {}, setAttribute: (k: string, v: string) => (attrs[k] = v) };
      },
    };
    (globalThis as { document?: unknown }).document = fakeDoc;
    try {
      announce('Added 250 ml of water');
      jest.advanceTimersByTime(60);
      announce('Added 250 ml of water');
      jest.advanceTimersByTime(60);
      expect(appended).toHaveLength(1);
      expect(appended[0]!.attrs['aria-live']).toBe('polite');
      expect(appended[0]!.textContent).toBe('Added 250 ml of water');
    } finally {
      delete (globalThis as { document?: unknown }).document;
      Object.defineProperty(Platform, 'OS', { value: original, configurable: true });
    }
  });

  it('reads plain text from simple children', () => {
    expect(textOf('a')).toBe('a');
    expect(textOf(['Logged', 2, 'items'])).toBe('Logged 2 items');
    expect(textOf(createElement(Text, null, 'Saved'))).toBe('Saved');
    expect(textOf({})).toBe('');
  });
});
