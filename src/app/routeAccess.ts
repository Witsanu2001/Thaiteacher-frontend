export type RouteAccess = {
  signedIn: boolean;
  admin: boolean;
  viewing: boolean;
  demo: boolean;
  free: boolean;
  aiAllowed: boolean;
  readOnly: boolean;
};

// Check direct URLs as well as menu navigation, before mounting page components.
export function canAccessRoute(pathname: string, access: RouteAccess): boolean {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return true;
  if (path.startsWith('/admin/')) return access.signedIn && access.admin && !access.demo;
  const finance = (access.signedIn || access.demo) && (!access.admin || access.viewing);
  if (path === '/guide') return access.signedIn || access.demo;
  if (!path.startsWith('/finance')) return false;
  if (!finance) return false;
  switch (path) {
    case '/finance/school-team':
      return access.signedIn && !access.demo && !access.admin && !access.viewing && !access.free && !access.readOnly;
    case '/finance/profile':
      return access.signedIn && !access.demo && !access.viewing;
    case '/finance/settings':
      return access.signedIn && !access.demo && !access.viewing && !access.readOnly;
    case '/finance/gimini-ai':
      return access.signedIn && !access.demo && access.aiAllowed;
    default:
      return ['/finance', '/finance/school-finance', '/finance/report-dates', '/finance/money-register', '/finance/income-expense', '/finance/vouchers', '/finance/loan-contracts', '/finance/projects', '/finance/exports', '/finance/report-settings', '/finance/contact', '/finance/guide'].includes(path);
  }
}
