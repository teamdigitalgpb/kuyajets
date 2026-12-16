import { MotionConfig } from "framer-motion";
import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import AboutPage from "@/app/about/page";
import AdminPage from "@/app/admin/page";
import ContactPage from "@/app/contact/page";
import Home from "@/app/page";
import ProductsPage from "@/app/products/page";
import { usePathname } from "./shims/navigation";

const routes: Record<string, () => React.ReactElement> = {
  "/": Home, "/products/": ProductsPage, "/about/": AboutPage, "/contact/": ContactPage, "/admin/": AdminPage,
};

function App() {
  const path = usePathname();
  useEffect(() => { window.scrollTo(0, 0); }, [path]);
  const Page = routes[path] ?? Home;
  return (
    <MotionConfig reducedMotion="user">
      <Header />
      <main id="main"><Page key={path} /></main>
      <Footer />
    </MotionConfig>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
