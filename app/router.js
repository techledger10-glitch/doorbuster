// Hash routes: #/ is the list, #/deal/<id> is one deal. The router only reads the hash and hands the
// matched view to a callback; the app decides what to render.

export function parseHash(hash) {
  const raw = String(hash || '').replace(/^#/, '');
  const match = raw.match(/^\/deal\/([^/?#]+)/);
  if (match) return { name: 'deal', id: decodeURIComponent(match[1]) };
  return { name: 'list' };
}

export function dealHash(id) {
  return `#/deal/${encodeURIComponent(id)}`;
}

export function startRouter(onChange) {
  const handler = () => onChange(parseHash(location.hash));
  window.addEventListener('hashchange', handler);
  handler();
  return () => window.removeEventListener('hashchange', handler);
}
