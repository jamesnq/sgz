import React from 'react'
import { defaultLogo } from '@/utilities/constants'
import { cn } from '@/utilities/ui'
import { SantaHatSvg } from '@/components/seasonal/SantaHatSvg'

interface Props {
  className?: string
  loading?: 'lazy' | 'eager'
  priority?: 'auto' | 'high' | 'low'
  santaHat?: boolean
}

export const Logo = (props: Props) => {
  const { loading: loadingFromProps, priority: priorityFromProps, className, santaHat } = props

  const loading = loadingFromProps || 'lazy'
  const priority = priorityFromProps || 'low'

  const img = (
    /* eslint-disable @next/next/no-img-element */
    <img
      alt="Sub Game Zone Logo"
      loading={loading}
      fetchPriority={priority}
      decoding="async"
      width={40}
      height={40}
      className={cn('max-w-[12rem] w-auto h-[40px]', className)}
      src={defaultLogo}
    />
  )

  if (!santaHat) {
    return img
  }

  return (
    <span className="relative inline-flex items-center">
      {img}
      <SantaHatSvg className="absolute -top-2.5 -left-2 w-7 h-5 -rotate-12" />
    </span>
  )
}
