import React from 'react'

export interface HowToStepItem {
  name: string
  text: string
  url?: string
}

interface HowToStructuredDataProps {
  name: string
  description: string
  steps: HowToStepItem[]
  totalTime?: string
}

export const HowToStructuredData: React.FC<HowToStructuredDataProps> = ({
  name,
  description,
  steps,
  totalTime,
}) => {
  if (!steps || steps.length === 0) return null

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name,
    description,
    ...(totalTime ? { totalTime } : {}),
    step: steps.map((step, index) => ({
      '@type': 'HowToStep',
      position: index + 1,
      name: step.name,
      text: step.text,
      ...(step.url ? { url: step.url } : {}),
    })),
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
    />
  )
}
