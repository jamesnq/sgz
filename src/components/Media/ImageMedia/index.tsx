'use client'

import type { StaticImageData } from 'next/image'

import { cn } from '@/utilities/ui'
import NextImage from 'next/image'
import React from 'react'

import type { Props as MediaProps } from '../types'

import { cssVariables } from '@/cssVariables'
import { getMediaUrl } from '@/utilities/getMediaUrl'

const { breakpoints } = cssVariables

export const ImageMedia: React.FC<MediaProps> = (props) => {
  const {
    alt: altFromProps,
    fill,
    imgClassName,
    priority,
    resource,
    size: sizeFromProps,
    src: srcFromProps,
    loading: loadingFromProps,
  } = props

  let width: number | undefined
  let height: number | undefined
  let alt = altFromProps
  let src: StaticImageData | string = srcFromProps || ''
  let blurDataURL: string | undefined

  if (!src && resource && typeof resource === 'object') {
    const { alt: altFromResource, height: fullHeight, url, width: fullWidth, filename } = resource
    width = fullWidth!
    height = fullHeight!
    let parsedAlt = altFromResource || ''
    if (!parsedAlt && filename) {
      parsedAlt = filename.replace(/\.[^/.]+$/, "").replace(/[-_]/g, ' ')
    }
    alt = altFromProps || parsedAlt

    const cacheTag = resource.updatedAt

    src = getMediaUrl(url, cacheTag)
    
    if (resource && typeof resource === 'object' && 'blurDataURL' in resource && resource.blurDataURL) {
      blurDataURL = resource.blurDataURL as string
    }
  }

  const loading = loadingFromProps || (!priority ? 'lazy' : undefined)

  // NOTE: this is used by the browser to determine which image to download at different screen sizes
  const sizes = sizeFromProps
    ? sizeFromProps
    : Object.entries(breakpoints)
        .map(([, value]) => `(max-width: ${value}px) ${value}px`)
        .join(', ') + ', 100vw'
  const isFill = fill || (width == undefined && height == undefined)
  return (
    <picture>
      <NextImage
        alt={alt || ''}
        className={cn(imgClassName)}
        fill={isFill}
        height={!isFill ? height : undefined}
        priority={priority}
        quality={75}
        loading={loading}
        sizes={sizes}
        src={src}
        width={!isFill ? width : undefined}
        placeholder={blurDataURL ? 'blur' : 'empty'}
        blurDataURL={blurDataURL}
      />
    </picture>
  )
}
