import type { Metadata } from 'next'
import { DemoFlowControls } from '@/components/demo-flow-controls'
import './globals.css'

export const metadata: Metadata = {
  title: 'HABIT Experiment',
  description: 'Created by Jacopo',
  generator: 'v0.dev',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body>
        {children}
        <DemoFlowControls />
      </body>
    </html>
  )
}
