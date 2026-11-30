import "./globals.css";

export const metadata = {
  title: "PDV Patitas FAM",
  description: "Punto de venta e inventario de Patitas FAM",
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
