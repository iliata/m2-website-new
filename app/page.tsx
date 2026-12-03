import { Footer } from "@/components/Footer";
import { Brands } from "@/components/home/Brands";
import { Finder } from "@/components/home/Finder";
import { Hero } from "@/components/home/Hero";
import { NewInShowroom } from "@/components/home/NewInShowroom";
import { RoomsHouse } from "@/components/home/RoomsHouse";
import { SectionsGrid } from "@/components/home/SectionsGrid";
import { ShowroomBlock } from "@/components/home/ShowroomBlock";
import { Strengths } from "@/components/home/Strengths";
import { VisualizerTeaser } from "@/components/home/VisualizerTeaser";

/** Началната страница по _start/home.html, секция по секция. */
export default function HomePage() {
  return (
    <>
      <Hero />
      <main id="main">
        <Strengths />
        <SectionsGrid />
        <Finder />
        <RoomsHouse />
        <VisualizerTeaser />
        <NewInShowroom />
        <ShowroomBlock />
        <Brands />
      </main>
      <Footer />
    </>
  );
}
