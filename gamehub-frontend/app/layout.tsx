import './globals.css'

export const metadata = {
  title: 'GameHub - Your Ultimate Gaming Destination',
  description: 'Play amazing games and compete with players worldwide',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
