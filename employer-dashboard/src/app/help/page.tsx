import type { Metadata } from "next";
import { Help } from "@/components/public/Help";

export const metadata: Metadata = {
  title: "Help",
  description: "How to apply for jobs, stay safe and look after your account on JobFinder.",
};

export default function HelpPage() {
  return <Help />;
}
