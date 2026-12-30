import { fontVariables } from "../fonts";
import "../globals.css";

// Root layout for English-only developer pages (outside the [locale] routing).
export default function DevLayout({ children }: LayoutProps<"/dev">) {
  return (
    <html lang="en" className={`${fontVariables} h-full`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
