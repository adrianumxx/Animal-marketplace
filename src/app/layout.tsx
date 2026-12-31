import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { Fraunces, Plus_Jakarta_Sans, Fira_Code } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
  weight: ["300", "400", "600", "700", "900"],
  style: ["normal", "italic"],
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const firaCode = Fira_Code({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  title: {
    default: "PawTrust: pets from checked sellers in Benelux",
    template: "%s | PawTrust",
  },
  description:
    "Find a pet from breeders and shelters in Belgium, the Netherlands and Luxembourg. Our team checks each profile.",
  keywords: ["pets", "breeder", "dogs", "cats", "Belgium", "Netherlands", "Luxembourg", "verified"],
  openGraph: { type: "website", siteName: "PawTrust" },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={await getLocale()} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("pawtrust-theme");document.documentElement.setAttribute("data-theme",t==="light"?"light":"dark")}catch(e){}})()`,
          }}
        />
      </head>
      <body
        className={`${fraunces.variable} ${plusJakarta.variable} ${firaCode.variable}`}
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
