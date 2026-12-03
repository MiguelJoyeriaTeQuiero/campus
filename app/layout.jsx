import './global.css';

export const metadata = {
  title: { default: 'Formación · Te Quiero', template: '%s · Te Quiero' },
  description: 'Campus de formación de los equipos de Te Quiero.',
  manifest: '/campus.webmanifest',
  icons: { icon: '/marca/isotipo.svg', apple: '/marca/campus-192.png' },
};
export const viewport = { themeColor: '#00557F' };
export default function Layout({ children }) {
  return <html lang="es"><head>
    <link rel="preload" href="/marca/Poppins-Regular.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
    <link rel="preload" href="/marca/Poppins-SemiBold.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
    <link rel="stylesheet" href="/marca/fuentes.css" />
  </head><body>{children}</body></html>;
}

