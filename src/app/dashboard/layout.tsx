// Everything under /dashboard needs the signed-in user, so it renders per request.
export const instant = false;

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
