import { useEffect, useState } from "react"
import { Skeleton } from "@food/components/ui/skeleton"
import {
  HeroBannerSkeleton,
  LoadingSkeletonRegion,
  RestaurantGridSkeleton,
} from "@food/components/ui/loading-skeletons"

// Data must stay ready this long, so a refetch after zone detection doesn't flash the page.
const SETTLE_MS = 400
// Never keep the user stuck on a slow or failing network.
const MAX_WAIT_MS = 8000

// Module-level: resets only when the app is opened/reloaded, not on navigating back to Home.
let firstLoadDone = false

export function useFirstLoadSkeleton(ready) {
  const [visible, setVisible] = useState(() => !firstLoadDone)

  useEffect(() => {
    if (!visible) return undefined
    const timer = setTimeout(() => {
      firstLoadDone = true
      setVisible(false)
    }, MAX_WAIT_MS)
    return () => clearTimeout(timer)
  }, [visible])

  useEffect(() => {
    if (!visible || !ready) return undefined
    const timer = setTimeout(() => {
      firstLoadDone = true
      setVisible(false)
    }, SETTLE_MS)
    return () => clearTimeout(timer)
  }, [visible, ready])

  return visible
}

const onDark = "bg-white/15"

export default function HomeFirstLoadSkeleton() {
  return (
    <LoadingSkeletonRegion
      label="Loading home"
      className="fixed inset-0 z-[9999] overflow-hidden bg-white dark:bg-[#0a0a0a]"
    >
      <div className="mx-auto w-full md:max-w-[1140px] md:px-4 md:pt-4 lg:px-6">
        {/* Header, search and fest banner */}
        <div className="space-y-4 bg-gradient-to-b from-[#3a142c] to-[#1a0a14] px-4 pb-6 pt-4 md:rounded-3xl">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-2">
              <Skeleton className={`h-4 w-28 rounded-full ${onDark}`} />
              <Skeleton className={`h-3 w-44 rounded-full ${onDark}`} />
            </div>
            <Skeleton className={`h-10 w-10 rounded-full ${onDark}`} />
          </div>
          <Skeleton className={`h-12 w-full rounded-2xl ${onDark}`} />
          <div className="flex flex-col items-center gap-3 pt-3">
            <Skeleton className={`h-4 w-32 rounded-full ${onDark}`} />
            <Skeleton className={`h-8 w-60 rounded-full ${onDark}`} />
            <Skeleton className={`h-8 w-44 rounded-full ${onDark}`} />
            <div className="flex items-end gap-5 pt-4">
              <Skeleton className={`h-16 w-16 rounded-2xl ${onDark}`} />
              <Skeleton className={`h-24 w-24 rounded-[2rem] ${onDark}`} />
              <Skeleton className={`h-16 w-16 rounded-2xl ${onDark}`} />
            </div>
          </div>
        </div>

        <div className="space-y-5 px-4 py-4">
          {/* Categories */}
          <Skeleton className="h-6 w-56 rounded-full" />
          <div className="flex gap-3 overflow-hidden">
            {Array.from({ length: 8 }, (_, index) => (
              <div key={index} className="flex flex-none flex-col items-center gap-2">
                <Skeleton className="h-[68px] w-[68px] rounded-full sm:h-[84px] sm:w-[84px]" />
                <Skeleton className="h-3 w-14 rounded-full" />
              </div>
            ))}
          </div>

          <HeroBannerSkeleton compact />
          <RestaurantGridSkeleton count={4} />
        </div>
      </div>
    </LoadingSkeletonRegion>
  )
}
