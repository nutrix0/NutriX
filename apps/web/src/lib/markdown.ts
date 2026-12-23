import { Marked } from 'marked';

/**
 * Markdown → HTML for journal articles and legal documents. Raw HTML in the source is dropped, so
 * even content from the API can't inject markup or scripts.
 */
const md = new Marked({ gfm: true, renderer: { html: () => '' } });

export function renderMarkdown(source: string): string {
  return md.parse(source, { async: false });
}
