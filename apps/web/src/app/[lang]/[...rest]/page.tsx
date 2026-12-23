import { notFound } from 'next/navigation';

/** Any address no other route matches. */
export default function CatchAll() {
  notFound();
}
