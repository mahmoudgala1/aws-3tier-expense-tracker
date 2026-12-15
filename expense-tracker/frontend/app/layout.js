import "./globals.css";

export const metadata = { title: "My expenses" };

// Sets the theme before first paint to avoid a flash.
const themeScript = `
let t; try { t = localStorage.getItem("theme"); } catch {}
document.documentElement.dataset.theme = t || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
`;

export default function Layout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
