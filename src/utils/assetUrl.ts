/**
 * Resolves public asset paths relative to Vite's configured `base`
 * so assets resolve identically on:
 * - Localhost dev server (`BASE_URL = '/'`)
 * - AI Studio root preview (`BASE_URL = '/'`)
 * - GitHub Pages project subpath (`BASE_URL = './'` -> `https://user.github.io/repo/...`)
 * - Node unit test runs where `import.meta.env` may be undefined.
 */
export function assetUrl(path: string): string {
  const clean = path.replace(/^\/+/, '');
  let base = './';
  try {
    // Must read import.meta.env.BASE_URL directly so Vite statically inlines `base: './'`
    const viteBase = import.meta.env?.BASE_URL;
    if (typeof viteBase === 'string' && viteBase.length > 0) {
      base = viteBase;
    }
  } catch {
    base = './';
  }
  if (base === './' || base === '.') {
    return `./${clean}`;
  }
  return base.endsWith('/') ? `${base}${clean}` : `${base}/${clean}`;
}
