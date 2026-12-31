import type { Metadata } from "next";
import { DeleteAccount } from "@/components/public/DeleteAccount";

export const metadata: Metadata = {
  title: "Delete your JobFinder account",
  description: "Delete your JobFinder account and data on the web, without the app.",
};

export default function DeleteAccountPage() {
  return <DeleteAccount />;
}
