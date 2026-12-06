import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { LogoMark } from "@/components/Logo";

export default function NotFound() {
  return (
    <>
    <Header />
    <main id="main">
    <section className="container-grove flex min-h-[70vh] flex-col items-center justify-center py-24 text-center">
      <LogoMark className="w-20" />
      <p className="eyebrow mt-10 justify-center">Page not found</p>
      <h1 className="display mt-6 text-5xl sm:text-6xl">
        This path leads <em>back to the grove</em>
      </h1>
      <p className="mt-6 max-w-md text-muted">The page you were looking for has moved or no longer exists.</p>
      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <Link href="/" className="btn btn-primary">
          Return Home
        </Link>
        <Link href="/inquiries" className="btn btn-outline">
          Inquire Now
        </Link>
      </div>
    </section>
    </main>
    <Footer />
    </>
  );
}
