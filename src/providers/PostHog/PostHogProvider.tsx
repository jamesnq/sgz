'use client'

import { config } from '@/config'
import posthog from 'posthog-js'
import { PostHogProvider as PHProvider } from 'posthog-js/react'
import { useEffect, useRef } from 'react'
import SuspendedPostHogPageView from './PostHogPageView'
import { useAuth } from '../Auth'

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const initializedRef = useRef(false)
  const identifiedEmailRef = useRef<string | null>(null)

  useEffect(() => {
    if (initializedRef.current || !config.NEXT_PUBLIC_POSTHOG_KEY) return
    posthog.init(config.NEXT_PUBLIC_POSTHOG_KEY, {
      api_host: config.NEXT_PUBLIC_POSTHOG_HOST,
      capture_pageview: false,
      capture_pageleave: true,
      disable_session_recording: true,
      opt_in_site_apps: false,
    })
    initializedRef.current = true
  }, [])

  useEffect(() => {
    if (!initializedRef.current) return
    if (!user || !user.email) {
      if (identifiedEmailRef.current) {
        posthog.reset()
        identifiedEmailRef.current = null
      }
      posthog.set_config({
        disable_session_recording: true,
      })
      return
    }
    if (identifiedEmailRef.current !== user.email) {
      posthog.identify(user.email, { email: user.email })
      identifiedEmailRef.current = user.email
    }
    posthog.set_config({
      disable_session_recording: false,
    })
  }, [user, user?.email])

  return (
    <PHProvider client={posthog}>
      <SuspendedPostHogPageView />
      {children}
    </PHProvider>
  )
}
