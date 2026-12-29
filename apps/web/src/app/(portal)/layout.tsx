import { Suspense } from "react";
import { PortalShell } from "@/features/session/portal-shell";

export default function PortalLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense>
      <PortalShell restoreOnMount>{children}</PortalShell>
    </Suspense>
  );
}
