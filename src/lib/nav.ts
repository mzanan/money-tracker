export function isActivePath(pathname: string, href: string): boolean {
  return (pathname === "/home" ? "/" : pathname) === href;
}
