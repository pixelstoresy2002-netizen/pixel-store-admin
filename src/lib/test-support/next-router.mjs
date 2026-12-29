import React from 'react';

export const Navigation = React.createContext(null);
export function useRouter() {
  return React.useContext(Navigation).router;
}
export function useSearchParams() {
  return React.useContext(Navigation).params;
}
export function usePathname() {
  return React.useContext(Navigation).path;
}
export default function Link({ href, children, prefetch, ...rest }) {
  const router = useRouter();
  return React.createElement('a', { ...rest, href, onClick: () => router.push(href) }, children);
}

export function redirect(path) {
  throw new Error('REDIRECT:' + path);
}
