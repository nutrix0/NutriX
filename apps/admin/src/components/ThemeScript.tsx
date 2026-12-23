/** Applies the saved theme before first paint (absent = follow the system). Separate key from the website. */
export const THEME_KEY = 'nutrix.admin.theme';
const script = `try{var t=localStorage.getItem('${THEME_KEY}');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
