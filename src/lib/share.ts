/** Condivide con il menu nativo del telefono; se non c'è, copia negli appunti. */
export async function shareOrCopy(data: { title: string; text: string; url?: string }): Promise<'shared' | 'copied' | 'failed' | 'cancelled'> {
  try {
    if (navigator.share) { await navigator.share(data); return 'shared'; }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return 'cancelled';
  }
  try {
    await navigator.clipboard.writeText([data.title, data.text, data.url].filter(Boolean).join('\n'));
    return 'copied';
  } catch {
    return 'failed';
  }
}
