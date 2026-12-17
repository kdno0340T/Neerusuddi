import { SuperShell } from "@/components/super/super-nav";

export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <SuperShell>{children}</SuperShell>;
}
