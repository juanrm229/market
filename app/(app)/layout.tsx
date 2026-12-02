import { Suspense } from "react";
import { Sidebar } from "@/components/shell/Sidebar";
import { Topbar } from "@/components/shell/Topbar";
import { GlowTracker } from "@/components/shell/GlowTracker";
import { CommandPalette } from "@/components/shell/CommandPalette";
import { ViewerShell } from "@/components/shell/ViewerShell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh gap-0 lg:gap-4 lg:p-4">
      <Suspense fallback={<aside className="hidden w-[248px] shrink-0 lg:block" />}>
        <ViewerShell>
          {(viewer) => <Sidebar viewer={viewer} />}
        </ViewerShell>
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">
        <Suspense fallback={<div className="h-16" />}>
          <ViewerShell>{(viewer) => <Topbar viewer={viewer} />}</ViewerShell>
        </Suspense>
        <main className="mx-auto w-full max-w-[1560px] flex-1 px-4 pb-16 sm:px-6 lg:px-2">{children}</main>
      </div>
      <Suspense>
        <ViewerShell>{(viewer) => <CommandPalette perms={viewer.perms} />}</ViewerShell>
      </Suspense>
      <GlowTracker />
    </div>
  );
}
