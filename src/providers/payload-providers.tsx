import React from 'react'

import { AuthProvider } from './Auth'
import { ReactQueryProvider } from './react-query-provider'
import { ThemeProvider } from './Theme'

export const PayloadProviders: React.FC<{
  children: React.ReactNode
}> = ({ children }) => {
  return (
    <ReactQueryProvider>
      <AuthProvider>
        <ThemeProvider>{children}</ThemeProvider>
      </AuthProvider>
    </ReactQueryProvider>
  )
}
