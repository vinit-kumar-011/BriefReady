import type { Metadata } from "next";
import { Benefits } from "@/components/marketing/Benefits";
import { CtaBanner } from "@/components/marketing/CtaBanner";
import { Features } from "@/components/marketing/Features";
import { Footer } from "@/components/marketing/Footer";
import { Hero } from "@/components/marketing/Hero";
import { HeroDecor } from "@/components/marketing/HeroDecor";
import { Navbar } from "@/components/marketing/Navbar";
import { PageDecor } from "@/components/marketing/PageDecor";
import { Workflow } from "@/components/marketing/Workflow";

export const metadata: Metadata = {
  title: "BriefReady — A scope compiler for freelancers",
  description:
    "Turn client conversations into source-linked requirements, resolve open decisions and compare scope changes in a structured project brief.",
};

export default function HomePage() {
  return (
    <div className="relative isolate overflow-x-clip">
      <HeroDecor />
      <PageDecor />
      <Navbar />
      <main id="top">
        <Hero />
        <Workflow />
        <Features />
        <Benefits />
        <CtaBanner />
      </main>
      <Footer />
    </div>
  );
}