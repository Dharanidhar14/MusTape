import type { Metadata } from "next";
import { ManageTape } from "@/components/manage-tape";

export const metadata: Metadata = {
  title: "Manage Tape",
  robots: { index: false, follow: false, nocache: true }
};

export default function ManageRootPage() {
  return <ManageTape />;
}
