import { Suspense } from "react";
import { Sidebar } from "@/components/shell/Sidebar";
import { Topbar } from "@/components/shell/Topbar";
import { CommandPalette } from "@/components/shell/CommandPalette";
import { ViewerShell } from "@/components/shell/ViewerShell";
import { AppTitleBlock } from "@/components/shell/AppTitleBlock";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <Suspense fallback={<aside className="hidden w-[252px] shrink-0 border-r border-rule-2 bg-plate lg:block" />}>
        <ViewerShell>{(viewer) => <Sidebar viewer={viewer} />}</ViewerShell>
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">
        <Suspense fallback={<div className="h-14" />}>
          <ViewerShell>{(viewer) => <Topbar viewer={viewer} />}</ViewerShell>
        </Suspense>
        <main className="mx-auto w-full max-w-[1520px] flex-1 px-4 pb-14 sm:px-6 lg:px-8">
          {children}
          <Suspense>
            <AppTitleBlock />
          </Suspense>
        </main>
      </div>
      <Suspense>
        <ViewerShell>{(viewer) => <CommandPalette perms={viewer.perms} />}</ViewerShell>
      </Suspense>
    </div>
  );
}
