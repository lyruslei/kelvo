import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import { Suspense } from "react";
import BottomNav from "@/components/BottomNav";
import "./globals.css";

const barlow = Barlow({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const barlowCondensed = Barlow_Condensed({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const IPHONES = [
  [375, 667, 2], [414, 896, 2], [375, 812, 3], [414, 896, 3],
  [390, 844, 3], [428, 926, 3], [393, 852, 3], [430, 932, 3],
  [402, 874, 3], [420, 912, 3], [440, 956, 3],
];

export const metadata: Metadata = {
  title: "kelvo",
  description: "Log workouts and runs by chatting. See which muscles you hit today.",
  appleWebApp: {
    capable: true,
    title: "kelvo",
    statusBarStyle: "black-translucent",
    startupImage: IPHONES.map(([w, h, ratio]) => ({
      url: `/launch/${w * ratio}x${h * ratio}.png`,
      media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)`,
    })),
  },
  other: { "apple-mobile-web-app-capable": "yes" },
};

export const viewport: Viewport = {
  themeColor: "#0A0A0A",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${barlow.variable} ${barlowCondensed.variable}`}>
      <body>
        {children}
        {/* Suspense: the bar reads ?day= from the URL. */}
        <Suspense fallback={null}><BottomNav /></Suspense>
      </body>
    </html>
  );
}
