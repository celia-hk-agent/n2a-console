/** Resolve repository links without exposing filesystem reads or runtime state. */
export function repositoryPath(source: string, relative: string): string | undefined {
  let decoded: string;
  try { decoded = decodeURIComponent(relative); } catch { return undefined; }
  if (decoded.startsWith('/') || decoded.includes('\\')) return undefined;
  const parts = source.split('/').slice(0, -1);
  for (const part of decoded.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') { if (!parts.length) return undefined; parts.pop(); }
    else parts.push(part);
  }
  return parts.join('/');
}

export function resolveDocumentLink(
  value: string, source: string, documents: ReadonlySet<string>,
  pageIds: ReadonlyMap<string, string>, assets: ReadonlyMap<string, string>,
): string | undefined {
  if (/^(?:https?:|mailto:|tel:)/i.test(value) || /^(?:#|\?|\/(?!\/))/.test(value)) return value;
  if (/^[a-z][a-z\d+.-]*:/i.test(value) || value.startsWith('//')) return undefined;
  const [pathWithQuery, ...fragments] = value.split('#');
  const path = pathWithQuery.split('?')[0];
  const target = repositoryPath(source, path);
  if (!target) return undefined;
  const fragment = fragments.length ? '#' + fragments.join('#') : '';
  if (documents.has(target)) {
    const page = pageIds.get(target);
    return (page ? '?page=' + page : '?doc=' + encodeURIComponent(target)) + fragment;
  }
  if (assets.has(target)) return assets.get(target)! + fragment;
  if (target.startsWith('n2a/public/')) return '/' + target.slice('n2a/public/'.length) + fragment;
  return undefined;
}
