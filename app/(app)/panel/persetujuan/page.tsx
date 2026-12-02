import { Suspense } from "react";
import { getPanelData } from "@/lib/panel";
import { Guard, PageSkeleton } from "@/components/Guard";
import { PanelModeBanner } from "../PanelModeBanner";
import { ApprovalBoard } from "./ApprovalBoard";

export const metadata = { title: "Persetujuan harga" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Guard perm="approval.ajukan">
        {(v) => <Board email={v.email} canDecide={v.perms.includes("approval.putuskan")} />}
      </Guard>
    </Suspense>
  );
}

async function Board({ email, canDecide }: { email: string; canDecide: boolean }) {
  const d = await getPanelData();
  const list = canDecide ? d.approvals : d.approvals.filter((a) => a.pemohon === email);
  return (
    <>
      <PanelModeBanner mode={d.mode} error={d.error} />
      <ApprovalBoard approvals={list} canDecide={canDecide} />
    </>
  );
}
