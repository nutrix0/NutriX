import 'server-only';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { readingMinutes } from './format';
import type { Locale } from './locale';
import { parseFrontmatter } from './frontmatter';
import { renderMarkdown } from './markdown';

const DIR = path.join(process.cwd(), 'src', 'content', 'blog');

export interface Post {
  slug: string;
  locale: Locale;
  title: string;
  description: string;
  date: string;
  minutes: number;
  html: string;
}

/** Articles live in the repo as `<slug>.<locale>.md` (trusted content, rendered at build time). */
export async function listPosts(locale: Locale): Promise<Post[]> {
  const files = (await readdir(DIR)).filter((f) => f.endsWith(`.${locale}.md`));
  const posts = await Promise.all(files.map((f) => loadFile(f, locale)));
  return posts.sort((a, b) => (a.date < b.date ? 1 : -1));
}

export async function getPost(locale: Locale, slug: string): Promise<Post | null> {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  try {
    return await loadFile(`${slug}.${locale}.md`, locale);
  } catch {
    return null;
  }
}

export async function postSlugs(): Promise<string[]> {
  const files = await readdir(DIR);
  return [...new Set(files.filter((f) => f.endsWith('.md')).map((f) => f.split('.')[0] ?? ''))].filter(Boolean);
}

async function loadFile(file: string, locale: Locale): Promise<Post> {
  const raw = await readFile(path.join(DIR, file), 'utf8');
  const { data, body } = parseFrontmatter(raw);
  return {
    slug: file.slice(0, file.indexOf('.')),
    locale,
    title: data.title ?? '',
    description: data.description ?? '',
    date: data.date ?? '',
    minutes: readingMinutes(body),
    html: renderMarkdown(body),
  };
}
