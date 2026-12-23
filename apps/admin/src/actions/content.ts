'use server';

import { data } from '@nutrix/api';
import { adminAction, failure } from '@/lib/action';
import { str, type ActionResult } from '@/lib/action-result';
import { sessionApi } from '@/lib/auth/session';
import { isContentType, TYPE_LABEL, type ContentType } from '@/lib/content-spec';

const pages = (type: ContentType, key: string) => [`/content/${type}/${key}`, `/content/${type}`, '/content'];

function parseDoc(form: FormData): Record<string, unknown> | ActionResult {
  try {
    const doc = JSON.parse(str(form, 'data')) as unknown;
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) throw new Error('not an object');
    return doc as Record<string, unknown>;
  } catch {
    return {
      status: 'error',
      message: 'The JSON isn’t valid. Fix it in the Advanced view, or switch back to the form.',
    };
  }
}
const isResult = (x: unknown): x is ActionResult =>
  typeof x === 'object' &&
  x !== null &&
  'status' in x &&
  typeof (x as ActionResult).status === 'string' &&
  ['error', 'success', 'stepUp', 'signedOut', 'idle'].includes((x as ActionResult).status);

function checkType(type: string): asserts type is ContentType {
  if (!isContentType(type)) throw new Error('Unknown content type');
}

/** A new item: a draft that still has to be reviewed and published by someone else. */
export async function createItem(type: string, form: FormData): Promise<ActionResult> {
  checkType(type);
  const doc = parseDoc(form);
  if (isResult(doc)) return doc;
  const keyField = TYPE_LABEL[type].key;
  const key = str(form, 'key');
  const pattern = keyField === 'slug' ? /^[a-z0-9]+(-[a-z0-9]+)*$/ : /^[a-z0-9_]{3,40}$/;
  if (!pattern.test(key)) {
    return {
      status: 'error',
      message:
        keyField === 'slug'
          ? 'The slug is lowercase words joined by dashes, e.g. masala-oats.'
          : 'The code is 3–40 lowercase letters, digits or underscores.',
      fields: { key: 'Invalid' },
    };
  }
  return adminAction(
    async (api) => {
      await api.POST('/v1/admin/content/{type}', {
        params: { path: { type } },
        body: { data: { ...doc, [keyField]: key } },
      });
      return { redirect: `/content/${type}/${key}` };
    },
    { revalidate: [`/content/${type}`, '/content'], message: 'Draft created.' },
  );
}

export async function startDraft(type: string, key: string): Promise<ActionResult> {
  checkType(type);
  return adminAction(
    (api) =>
      api.POST('/v1/admin/content/{type}/{key}/draft', { params: { path: { type, key } }, body: {} }).then(() => {}),
    {
      revalidate: pages(type, key),
      message: 'Draft started from the live version.',
    },
  );
}

export async function saveDraft(type: string, key: string, etag: string, form: FormData): Promise<ActionResult> {
  checkType(type);
  const doc = parseDoc(form);
  if (isResult(doc)) return doc;
  return adminAction(
    async (api) => {
      const res = data(
        await api.PATCH('/v1/admin/content/{type}/{key}/draft', {
          params: { path: { type, key }, header: { 'If-Match': etag } },
          body: { data: doc },
        }),
      );
      const n = res.validation.errors.length;
      return {
        data: { derived: res.derived ?? null },
        message: n
          ? `Saved, with ${n} problem${n === 1 ? '' : 's'} to fix before it can be submitted.`
          : 'Saved. No problems found.',
      };
    },
    { revalidate: pages(type, key) },
  );
}

export async function submitDraft(type: string, key: string, etag: string): Promise<ActionResult> {
  checkType(type);
  return adminAction(
    (api) =>
      api
        .POST('/v1/admin/content/{type}/{key}/draft/submit', {
          params: { path: { type, key }, header: { 'If-Match': etag } },
        })
        .then(() => {}),
    { revalidate: pages(type, key), message: 'Sent for review. Someone else with publishing rights must approve it.' },
  );
}

export async function withdrawDraft(type: string, key: string): Promise<ActionResult> {
  checkType(type);
  return adminAction(
    (api) => api.DELETE('/v1/admin/content/{type}/{key}/draft', { params: { path: { type, key } } }).then(() => {}),
    {
      revalidate: pages(type, key),
      message: 'Draft withdrawn. The live version is unchanged.',
    },
  );
}

export async function commentDraft(type: string, key: string, form: FormData): Promise<ActionResult> {
  checkType(type);
  const text = str(form, 'text');
  if (!text) return { status: 'error', message: 'Write a comment first.', fields: { text: 'Required' } };
  return adminAction(
    (api) =>
      api
        .POST('/v1/admin/content/{type}/{key}/draft/comments', { params: { path: { type, key } }, body: { text } })
        .then(() => {}),
    {
      revalidate: pages(type, key),
      message: 'Comment added.',
    },
  );
}

export async function rejectDraft(type: string, key: string, etag: string, form: FormData): Promise<ActionResult> {
  checkType(type);
  const comment = str(form, 'comment');
  if (comment.length < 3)
    return { status: 'error', message: 'Tell the author what to change.', fields: { comment: 'Required' } };
  return adminAction(
    (api) =>
      api
        .POST('/v1/admin/content/{type}/{key}/draft/reject', {
          params: { path: { type, key }, header: { 'If-Match': etag } },
          body: { comment },
        })
        .then(() => {}),
    { revalidate: pages(type, key), message: 'Sent back to the author.' },
  );
}

export async function publishDraft(type: string, key: string, etag: string, form: FormData): Promise<ActionResult> {
  checkType(type);
  const reviewNote = str(form, 'reviewNote');
  return adminAction(
    (api) =>
      api
        .POST('/v1/admin/content/{type}/{key}/draft/publish', {
          params: { path: { type, key }, header: { 'If-Match': etag } },
          body: reviewNote ? { reviewNote } : {},
        })
        .then(() => {}),
    { revalidate: pages(type, key), message: 'Published. New plans use it now, and public pages refresh shortly.' },
  );
}

export async function retireItem(type: string, key: string, form: FormData): Promise<ActionResult> {
  checkType(type);
  const note = str(form, 'note');
  if (note.length < 3) return { status: 'error', message: 'Say why it’s being retired.', fields: { note: 'Required' } };
  return adminAction(
    (api) =>
      api
        .POST('/v1/admin/content/{type}/{key}/retire', { params: { path: { type, key } }, body: { note } })
        .then(() => {}),
    {
      revalidate: pages(type, key),
      message: 'Retired: hidden from search, plans and the website.',
    },
  );
}

export async function restoreItem(type: string, key: string, form: FormData): Promise<ActionResult> {
  checkType(type);
  const note = str(form, 'note');
  if (note.length < 3) return { status: 'error', message: 'Say why it’s coming back.', fields: { note: 'Required' } };
  return adminAction(
    (api) =>
      api
        .POST('/v1/admin/content/{type}/{key}/restore', { params: { path: { type, key } }, body: { note } })
        .then(() => {}),
    {
      revalidate: pages(type, key),
      message: 'Restored.',
    },
  );
}

/** Food search for the recipe ingredient picker. */
export async function searchFoods(q: string): Promise<{ key: string; name: string; status: string }[] | ActionResult> {
  if (q.trim().length < 2) return [];
  try {
    const api = await sessionApi();
    const res = data(
      await api.GET('/v1/admin/content/{type}', {
        params: { path: { type: 'foods' }, query: { q: q.trim(), limit: 12 } },
      }),
    );
    return res.items.map((i) => ({ key: i.key, name: i.name, status: i.status ?? 'draft' }));
  } catch (err) {
    return failure(err);
  }
}
