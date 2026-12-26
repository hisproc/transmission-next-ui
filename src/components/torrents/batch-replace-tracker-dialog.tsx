"use client"

import * as React from "react"
import { Globe, RefreshCw, AlertCircle, Search, ArrowRight, ListCheck } from "lucide-react"
import { BatchTorrentList } from "@/components/torrents/batch-torrent-list"
import { BatchInputWithDropdown } from "@/components/batch-input-with-dropdown"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"
import { rpc } from "@/lib/rpc-client"
import { useI18n } from "@/lib/i18n-context"

interface BatchReplaceTrackerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

interface MatchingTorrent {
  id: number
  name: string
  trackers: Array<{ announce: string; tier: number }>
  matchFullUrl: string // The full original URL of the matching tracker
}

export function BatchReplaceTrackerDialog({ open, onOpenChange, onSuccess }: BatchReplaceTrackerDialogProps) {
  const [oldTracker, setOldTracker] = React.useState("")
  const [newTracker, setNewTracker] = React.useState("")
  const [isSearching, setIsSearching] = React.useState(false)
  const [isReplacing, setIsReplacing] = React.useState(false)
  const [matchingTorrents, setMatchingTorrents] = React.useState<MatchingTorrent[]>([])
  const [availableTrackers, setAvailableTrackers] = React.useState<string[]>([])
  const [step, setStep] = React.useState<"input" | "confirm">("input")
  const { t } = useI18n()

  // Fetch unique trackers when dialog opens
  React.useEffect(() => {
    if (open) {
      const fetchTrackers = async () => {
        try {
          const { torrents } = await rpc.getTorrents(["trackers"])
          const trackerSet = new Set<string>()
          torrents.forEach((tor: { trackers?: Array<{ announce: string }> }) => {
            tor.trackers?.forEach((tr: { announce: string }) => {
              if (tr.announce) {
                // Strip parameters after '?' if they exist
                const baseUrl = tr.announce.split('?')[0]
                trackerSet.add(baseUrl)
              }
            })
          })
          setAvailableTrackers(Array.from(trackerSet).sort())
        } catch (error) {
          console.error("Failed to fetch trackers:", error)
        }
      }
      fetchTrackers()
    }
  }, [open])

  const handleSearch = async () => {
    if (!oldTracker.trim()) return

    setIsSearching(true)
    try {
      const { torrents } = await rpc.getTorrents(["id", "name", "trackers"])
      const matches: MatchingTorrent[] = []

      torrents.forEach((tor: { id: number; name: string; trackers?: Array<{ announce: string; tier?: number }> }) => {
        const matchesInTorrent = tor.trackers?.filter((tr: { announce: string }) =>
          tr.announce && tr.announce.startsWith(oldTracker.trim())
        )

        if (matchesInTorrent && matchesInTorrent.length > 0) {
          // If we found a match, we store the torrent and its trackers
          matches.push({
            id: tor.id,
            name: tor.name,
            trackers: tor.trackers!.map((tr: { announce: string; tier?: number }) => ({ announce: tr.announce, tier: tr.tier || 0 })),
            matchFullUrl: matchesInTorrent[0].announce // Use first match for preview
          })
        }
      })

      setMatchingTorrents(matches)
      if (matches.length > 0) {
        setStep("confirm")
      } else {
        toast.error(t('common.no_matching_torrents'))
      }
    } catch (error) {
      console.error("Search failed:", error)
      toast.error(t('common.action_failed'))
    } finally {
      setIsSearching(false)
    }
  }

  const handleReplace = async () => {
    if (!newTracker.trim()) return

    setIsReplacing(true)
    let successCount = 0
    try {
      const oldPrefix = oldTracker.trim()
      const newPrefix = newTracker.trim()

      for (const item of matchingTorrents) {
        try {
          // Update all matching trackers in this torrent's list
          const updatedTrackers = item.trackers.map(tr => {
            if (tr.announce.startsWith(oldPrefix)) {
              return { ...tr, announce: tr.announce.replace(oldPrefix, newPrefix) }
            }
            return tr
          })

          // Sort by tier to ensure blank lines work correctly
          updatedTrackers.sort((a, b) => a.tier - b.tier)

          // Build trackerList string: URLs one per line, blank line between tiers
          let trackerListString = ""
          let currentTier = -1
          
          updatedTrackers.forEach((tr) => {
            if (currentTier !== -1 && tr.tier !== currentTier) {
              trackerListString += "\n" // Blank line between tiers
            }
            trackerListString += tr.announce + "\n"
            currentTier = tr.tier
          })

          // Apply full replacement using the modern 'trackerList' parameter
          await rpc.setTorrent([item.id], {
             trackerList: trackerListString.trim()
          })
          
          successCount++
        } catch (e) {
          console.error(`Failed to replace tracker for torrent ${item.id}:`, e)
        }
      }

      toast.success(t('common.replace_success', { count: successCount }))
      onOpenChange(false)
      onSuccess?.()
      setStep("input")
      setOldTracker("")
      setNewTracker("")
      setMatchingTorrents([])
    } catch (error) {
      console.error("Batch replace failed:", error)
      toast.error(t('common.action_failed'))
    } finally {
      setIsReplacing(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => {
        if (!isReplacing) {
            onOpenChange(v)
            if (!v) {
                setStep("input")
                setMatchingTorrents([])
            }
        }
    }}>
      <DialogContent className="sm:max-w-[500px] rounded-3xl border-none shadow-2xl bg-card border border-muted/20 p-0 overflow-hidden flex flex-col max-h-[calc(100svh-2rem)]">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-muted/50 bg-muted/20 shrink-0">
             <div>
                <DialogTitle className="text-2xl font-medium tracking-tight">{t('common.batch_replace_tracker')}</DialogTitle>
                <DialogDescription className="text-base font-medium opacity-70">
                   {step === "input"
                     ? t('common.replace_tracker_desc')
                     : t('common.batch_found_count', { count: matchingTorrents.length })}
                </DialogDescription>
             </div>
        </DialogHeader>

        <div className="p-6 overflow-y-auto flex-1">
          {step === "input" ? (
            <div className="space-y-4">
              <BatchInputWithDropdown
                label={t('common.old_tracker')}
                placeholder="https://tracker.example.com/announce"
                value={oldTracker}
                onChange={setOldTracker}
                options={availableTrackers}
                icon={Globe}
                optionIcon={Globe}
              />

              <div className="space-y-2">
                <label className="text-sm font-medium uppercase tracking-widest text-muted-foreground/60 ml-1">{t('common.new_tracker')}</label>
                <div className="relative group/input">
                  <ArrowRight className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground group-focus-within/input:text-primary transition-colors" />
                  <Input
                    placeholder="https://tracker.new.com/announce"
                    value={newTracker}
                    onChange={(e) => setNewTracker(e.target.value)}
                    className="pl-11 h-14 text-sm rounded-2xl bg-muted/30 border-none transition-all focus-visible:ring-2 focus-visible:ring-primary/20 font-medium"
                  />
                </div>
              </div>

              <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4 flex gap-3">
                <AlertCircle className="h-5 w-5 text-amber-500 shrink-0" />
                <p className="text-sm text-amber-700 dark:text-amber-400 leading-relaxed font-medium">
                  {t('common.replace_tracker_warning')}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
               <div className="flex items-center justify-between px-1">
                  <span className="text-sm font-medium uppercase tracking-widest text-muted-foreground/60">{t('common.affected_torrents')}</span>
                  <span className="text-xs font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full">{matchingTorrents.length}</span>
               </div>
                <BatchTorrentList torrents={matchingTorrents} />
               
               <div className="flex flex-col sm:flex-row items-center justify-center gap-4 py-4 px-2">
                  <div className="flex flex-col items-center gap-2 min-w-0 w-full sm:flex-1">
                    <span className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground/40">PREFIX OLD</span>
                    <div className="w-full bg-muted/50 p-3 rounded-2xl border border-muted/50 text-center transition-colors group/old">
                      <span className="text-xs font-mono font-medium break-all line-clamp-2 leading-relaxed" title={oldTracker}>{oldTracker}</span>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-center sm:mt-6">
                    <ArrowRight className="h-5 w-5 text-primary opacity-30 rotate-90 sm:rotate-0" />
                  </div>
                  
                  <div className="flex flex-col items-center gap-2 min-w-0 w-full sm:flex-1">
                    <span className="text-[10px] font-medium uppercase tracking-widest text-primary/40">PREFIX NEW</span>
                    <div className="w-full bg-primary/5 p-3 rounded-2xl border border-primary/20 text-center transition-colors">
                      <span className="text-xs font-mono font-medium text-primary break-all line-clamp-2 leading-relaxed" title={newTracker}>{newTracker}</span>
                    </div>
                  </div>
               </div>
            </div>
          )}
        </div>

        <DialogFooter className="p-6 bg-muted/10 border-t border-muted/50 shrink-0">
          {step === "input" ? (
            <Button
              className="w-full h-12 rounded-2xl font-medium tracking-widest uppercase transition-all shadow-lg shadow-primary/20 bg-primary hover:scale-[1.01] active:scale-[0.99] text-xs"
              onClick={handleSearch}
              disabled={isSearching || !oldTracker || !newTracker}
            >
              {isSearching ? <RefreshCw className="h-4 w-4 animate-spin" /> : 
               <><Search className="h-4 w-4 mr-2" /> {t('common.scan_torrents')}</>}
            </Button>
          ) : (
            <div className="flex gap-3 w-full">
              <Button
                variant="ghost"
                className="flex-1 h-12 rounded-2xl font-medium tracking-widest uppercase text-xs"
                onClick={() => setStep("input")}
                disabled={isReplacing}
              >
                {t('common.go_back')}
              </Button>
              <Button
                className="flex-[2] h-12 rounded-2xl font-medium tracking-widest uppercase text-xs shadow-lg shadow-primary/20"
                onClick={handleReplace}
                disabled={isReplacing}
              >
                {isReplacing ? <RefreshCw className="h-4 w-4 animate-spin" /> : 
                 <><ListCheck className="h-4 w-4 mr-2" /> {t('common.replace_confirm')}</>}
              </Button>
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
