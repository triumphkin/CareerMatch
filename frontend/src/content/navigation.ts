export const navigation = [
  { href: "/", label: "Overview", title: "Overview" },
  { href: "/demo", label: "Try V1", title: "Try CareerMatch" },
  { href: "/evaluation", label: "Evaluation", title: "Evaluation" },
  { href: "/about", label: "About & résumé", title: "About & résumé" },
] as const;

export function isCurrentRoute(pathname: string, href: string): boolean {
  return pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
}

export function pageTitle(pathname: string): string {
  const current = navigation.find(({ href }) => isCurrentRoute(pathname, href));
  return `${current?.title ?? "Page not found"} | CareerMatch`;
}
