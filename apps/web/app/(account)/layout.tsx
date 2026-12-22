import { SiteShell } from "@/components/site-shell";

export default function AccountLayout({ children }: LayoutProps<"/">) {
  return <SiteShell>{children}</SiteShell>;
}
