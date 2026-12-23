/**
 * Runs before first paint: applies the saved theme ('light' | 'dark'; absent = follow the system) so
 * there's no flash of the wrong theme. The toggle writes the same key.
 */
export const THEME_KEY = 'nutrix.theme';

const script = `try{var t=localStorage.getItem('${THEME_KEY}');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
