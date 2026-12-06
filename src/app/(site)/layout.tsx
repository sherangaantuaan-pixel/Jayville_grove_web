import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Motion from "@/components/Motion";
import MobileInquiryBar from "@/components/MobileInquiryBar";

/** Public website chrome (the owner dashboard under /admin has its own layout). */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main id="main">{children}</main>
      <Footer />
      <MobileInquiryBar />
      <Motion />
    </>
  );
}
