'use client'
import { Badge } from '@/components/ui/badge'
import { FilterTooltip } from '@/components/ui/filter-tooltip'
import { TooltipProvider } from '@/components/ui/tooltip'
import { cn } from '@/utilities/ui'
import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { RefinementListProps } from 'react-instantsearch'
import { useClearRefinements, useRefinementList } from 'react-instantsearch'

export const RefinementList = (
  props: RefinementListProps & { title?: string; className?: string },
) => {
  const {
    items,
    refine,
    searchForItems: _searchForItems,
    createURL: _createURL,
  } = useRefinementList(props)

  const { refine: clearRefinements } = useClearRefinements({
    includedAttributes: [props.attribute],
  })

  const { title, className } = props
  const [hasSelectedItems, setHasSelectedItems] = useState(false)

  const selectedItems = items.filter((item) => item.isRefined)

  useEffect(() => {
    setHasSelectedItems(selectedItems.length > 0)
  }, [selectedItems.length])

  const unselectedItems = items.filter((item) => !item.isRefined)

  const handleClearAll = () => {
    clearRefinements()
  }

  const handleItemClick = (item: (typeof items)[0]) => {
    refine(item.value)
  }

  const ClearFiltersButton = () => (
    <button
      onClick={handleClearAll}
      className="text-xs text-muted-foreground hover:text-primary flex items-center"
    >
      <X className="h-3 w-3 mr-1" />
      Xóa bộ lọc
    </button>
  )

  return (
    <div
      className={cn(
        'rounded-[24px] bg-sgz-surface border border-sgz-border p-6 shadow-xl',
        className,
      )}
    >
      {title ? (
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-white">{title}</h2>
          {hasSelectedItems && <ClearFiltersButton />}
        </div>
      ) : null}

      {!title && hasSelectedItems && (
        <div className="flex justify-end mb-4">
          <ClearFiltersButton />
        </div>
      )}

      <div className="relative">
        <div className="max-h-[400px] overflow-y-auto pr-2 overflow-x-hidden scrollbar-thin scrollbar-thumb-sgz-border scrollbar-track-transparent">
          <div className="flex flex-wrap gap-2 min-h-[40px]">
            <TooltipProvider delayDuration={300}>
              {selectedItems.map((item) => (
                <div key={`selected-${item.value}`} className="max-w-full transition-all duration-150">
                  <FilterTooltip label={item.label}>
                    {(textRef) => (
                      <button
                        className="max-w-full flex items-center px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors border bg-primary text-primary-foreground border-primary"
                        onClick={() => handleItemClick(item)}
                      >
                        <span ref={textRef} className="truncate">
                          {item.label}
                        </span>
                        <span className="opacity-80 text-xs ml-1.5 shrink-0 tabular-nums">
                          ({item.count})
                        </span>
                      </button>
                    )}
                  </FilterTooltip>
                </div>
              ))}

              {unselectedItems.map((item) => (
                <div key={item.value} className="max-w-full transition-all duration-150">
                  <FilterTooltip label={item.label}>
                    {(textRef) => (
                      <button
                        className="max-w-full flex items-center px-3 py-1.5 rounded-lg text-sm font-medium transition-colors border bg-transparent text-muted-foreground border-border hover:border-primary/60 hover:text-foreground"
                        onClick={() => handleItemClick(item)}
                      >
                        <span ref={textRef} className="truncate">
                          {item.label}
                        </span>
                        <span className="opacity-70 text-xs ml-1.5 shrink-0 tabular-nums">
                          ({item.count})
                        </span>
                      </button>
                    )}
                  </FilterTooltip>
                </div>
              ))}
            </TooltipProvider>
          </div>
        </div>

        {selectedItems.length === 0 && unselectedItems.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center pt-8">
            <p className="text-sm text-sgz-textMuted">Không tìm thấy danh mục phù hợp</p>
          </div>
        )}
      </div>
    </div>
  )
}

export const RefinementListHorizontal = (
  props: RefinementListProps & { title?: string; className?: string },
) => {
  const { items, refine } = useRefinementList(props)
  const { title, className } = props

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {title && <span className="text-sm font-medium">{title}:</span>}
      <TooltipProvider delayDuration={300}>
        <div className="flex flex-wrap gap-2">
          {items.map((item) => (
            <div key={item.label} className="max-w-full transition-opacity duration-200">
              <FilterTooltip label={item.label}>
                {(textRef) => (
                  <Badge
                    variant={item.isRefined ? 'default' : 'outline'}
                    className={cn(
                      'cursor-pointer transition-all duration-300 hover:shadow-md hover:-translate-y-1 transform-gpu max-w-full',
                      item.isRefined && 'bg-primary text-primary-foreground',
                    )}
                    onClick={() => refine(item.value)}
                  >
                    <span ref={textRef} className="truncate">
                      {item.label}
                    </span>
                    <span className="ml-1 text-xs shrink-0">{item.count}</span>
                  </Badge>
                )}
              </FilterTooltip>
            </div>
          ))}
          {items.length === 0 && (
            <p className="text-sm text-muted-foreground">Không có tùy chọn nào</p>
          )}
        </div>
      </TooltipProvider>
    </div>
  )
}
