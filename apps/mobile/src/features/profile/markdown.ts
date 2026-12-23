/** Small Markdown subset used by the legal documents: headings, quotes, lists, tables, bold. */

export type Inline = { text: string; bold: boolean };
export type Block =
  | { type: 'heading'; level: 1 | 2 | 3; text: Inline[] }
  | { type: 'paragraph'; text: Inline[] }
  | { type: 'quote'; text: Inline[] }
  | { type: 'list'; ordered: boolean; items: Inline[][] }
  | { type: 'table'; header: Inline[][]; rows: Inline[][][] };

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  for (const part of parts) {
    if (!part) continue;
    const bold = part.startsWith('**') && part.endsWith('**') && part.length > 4;
    // Links: keep the label, drop the target (documents are read in-app).
    const clean = (bold ? part.slice(2, -2) : part).replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/`([^`]+)`/g, '$1');
    out.push({ text: clean, bold });
  }
  return out;
}

const cells = (line: string): string[] =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());

const isTableDivider = (line: string) => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(line);

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();
    if (!trimmed) {
      i++;
      continue;
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(trimmed);
    if (heading) {
      const level = Math.min(3, heading[1]!.length) as 1 | 2 | 3;
      blocks.push({ type: 'heading', level, text: parseInline(heading[2]!) });
      i++;
      continue;
    }
    if (trimmed.startsWith('>')) {
      const quote: string[] = [];
      while (i < lines.length && (lines[i] ?? '').trim().startsWith('>')) {
        quote.push((lines[i] ?? '').trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'quote', text: parseInline(quote.join(' ')) });
      continue;
    }
    if (trimmed.startsWith('|') && isTableDivider(lines[i + 1] ?? '')) {
      const header = cells(trimmed).map(parseInline);
      i += 2;
      const rows: Inline[][][] = [];
      while (i < lines.length && (lines[i] ?? '').trim().startsWith('|')) {
        rows.push(cells(lines[i] ?? '').map(parseInline));
        i++;
      }
      blocks.push({ type: 'table', header, rows });
      continue;
    }
    const listItem = /^([-*]|\d+[.)])\s+(.*)$/;
    if (listItem.test(trimmed)) {
      const ordered = /^\d/.test(trimmed);
      const items: Inline[][] = [];
      while (i < lines.length) {
        const m = listItem.exec((lines[i] ?? '').trim());
        if (m) {
          items.push(parseInline(m[2]!));
          i++;
        } else if ((lines[i] ?? '').startsWith('  ') && (lines[i] ?? '').trim() && items.length) {
          // Continuation line of the previous item.
          const last = items[items.length - 1]!;
          last.push({ text: ' ', bold: false }, ...parseInline((lines[i] ?? '').trim()));
          i++;
        } else break;
      }
      blocks.push({ type: 'list', ordered, items });
      continue;
    }
    const para: string[] = [];
    while (i < lines.length) {
      const l = (lines[i] ?? '').trim();
      if (!l || /^(#{1,6}\s|>|\||[-*]\s|\d+[.)]\s)/.test(l)) break;
      para.push(l);
      i++;
    }
    blocks.push({ type: 'paragraph', text: parseInline(para.join(' ')) });
  }
  return blocks;
}
