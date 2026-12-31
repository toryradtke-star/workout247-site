import type { Metadata } from "next";
import localFont from "next/font/local";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

// The files are in the repo (latin subset, from Google Fonts) because fetching
// them at build time failed on Vercel whenever the build cache was skipped.
const archivo = localFont({
  src: "./fonts/archivo.woff2",
  weight: "400 800",
  variable: "--font-archivo",
  display: "swap",
});

const archivoBlack = localFont({
  src: "./fonts/archivo-black.woff2",
  weight: "400",
  variable: "--font-archivo-black",
  display: "swap",
});

const plexMono = localFont({
  src: [
    { path: "./fonts/ibm-plex-mono-400.woff2", weight: "400" },
    { path: "./fonts/ibm-plex-mono-500.woff2", weight: "500" },
    { path: "./fonts/ibm-plex-mono-600.woff2", weight: "600" },
  ],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Workout 24/7",
  description:
    "24-hour keycard gym with two Minnesota locations: Wells and Osakis.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${archivoBlack.variable} ${plexMono.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
