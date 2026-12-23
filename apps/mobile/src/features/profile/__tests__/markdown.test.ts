import { parseInline, parseMarkdown } from '../markdown';

describe('parseMarkdown', () => {
  it('parses headings, quotes, paragraphs, lists and tables', () => {
    const md = [
      '> **DRAFT** not in force.',
      '',
      '# Terms',
      '',
      'First line',
      'continues here.',
      '',
      '- one',
      '- **two**',
      '',
      '1. first',
      '2. second',
      '',
      '| Data | Why |',
      '| ---- | --- |',
      '| Email | **Account** |',
    ].join('\n');
    const blocks = parseMarkdown(md);
    expect(blocks.map((b) => b.type)).toEqual(['quote', 'heading', 'paragraph', 'list', 'list', 'table']);
    expect(blocks[2]).toEqual({ type: 'paragraph', text: [{ text: 'First line continues here.', bold: false }] });
    expect(blocks[3]).toMatchObject({ ordered: false, items: [[{ text: 'one' }], [{ text: 'two', bold: true }]] });
    expect(blocks[4]).toMatchObject({ ordered: true });
    expect(blocks[5]).toMatchObject({
      header: [[{ text: 'Data' }], [{ text: 'Why' }]],
      rows: [[[{ text: 'Email' }], [{ text: 'Account', bold: true }]]],
    });
  });
  it('keeps link labels and strips code ticks', () => {
    expect(parseInline('See [privacy](https://x.test) and `code`')).toEqual([
      { text: 'See privacy and code', bold: false },
    ]);
  });
});
