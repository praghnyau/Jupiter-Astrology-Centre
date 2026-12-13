import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Jupiter Astrology Centre | Aligning Your Stars",
  description: "Thoughtful, personal astrology consultations to help you find clarity for the path ahead.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
