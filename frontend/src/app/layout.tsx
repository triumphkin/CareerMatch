import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppProviders } from "@/components/layout/app-providers";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import "@/styles/globals.css";

export const metadata: Metadata = {
  description: "Explore evidence-backed job matching. Compare requirements and inspect the sources behind each match.",
  applicationName: "CareerMatch",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#ffffff", colorScheme: "light" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" style={{ backgroundColor: "#ffffff", color: "#121510", colorScheme: "light" }}>
      <body>
        <AppProviders>
          <a className="skip-link" href="#main-content">Skip to main content</a>
          <Header />
          <main id="main-content" className="shell-container page-content" tabIndex={-1}>{children}</main>
          <Footer />
        </AppProviders>
      </body>
    </html>
  );
}
