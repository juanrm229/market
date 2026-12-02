import { Suspense } from "react";
import { getPanelData } from "@/lib/panel";
import { superadminEmails } from "@/lib/auth";
import { Guard, PageSkeleton } from "@/components/Guard";
import { PanelModeBanner } from "../PanelModeBanner";
import { UserManager } from "./UserManager";

export const metadata = { title: "Pengguna" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="panel.pengguna">{(v) => <Users me={v.email} />}</Guard>
    </Suspense>
  );
}

async function Users({ me }: { me: string }) {
  const d = await getPanelData();
  return (
    <>
      <PanelModeBanner mode={d.mode} error={d.error} />
      <UserManager users={d.users.map(({ row: _row, ...u }) => u)} me={me} envSupers={superadminEmails()} />
    </>
  );
}
