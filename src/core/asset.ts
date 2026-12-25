import names from 'virtual:asset-names';

/** Address of a file in public/assets. In the finished build its name carries a fingerprint of its contents. */
export function asset(path: string) {
  const name = names[path];
  if (import.meta.env.PROD && !name) throw new Error(`No such asset: ${path}`);
  return `assets/${name ?? path}`;
}
