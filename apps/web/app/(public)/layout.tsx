import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-page px-5 outline-none sm:px-8 lg:px-0"
      >
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
