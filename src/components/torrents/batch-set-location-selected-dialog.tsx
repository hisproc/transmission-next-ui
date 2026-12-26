"use client"

import * as React from "react"
import { FolderOpen, Check, RefreshCw, ListCheck } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { LocationInput } from "@/components/location-input"
import { toast } from "sonner"
import { rpc } from "@/lib/rpc-client"
import { useI18n } from "@/lib/i18n-context"
import { cn } from "@/lib/utils"

interface BatchSetLocationSelectedDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedIds: number[]
  onSuccess?: () => void
}

export function BatchSetLocationSelectedDialog({
  open,
  onOpenChange,
  selectedIds,
  onSuccess,
}: BatchSetLocationSelectedDialogProps) {
  const [location, setLocation] = React.useState("")
  const [moveData, setMoveData] = React.useState(false)
  const [verifyAfter, setVerifyAfter] = React.useState(false)
  const [isApplying, setIsApplying] = React.useState(false)
  const { t } = useI18n()

  const resetState = () => {
    setLocation("")
    setMoveData(false)
    setVerifyAfter(false)
  }

  const handleApply = async () => {
    const targetLocation = location.trim()
    if (!targetLocation || selectedIds.length === 0) return

    setIsApplying(true)
    try {
      await rpc.setTorrentLocation(selectedIds, targetLocation, moveData)

      if (verifyAfter) {
        await rpc.verifyTorrents(selectedIds)
        toast.success(
          t("common.set_location_and_verify_success", {
            count: selectedIds.length,
          }),
        )
      } else {
        toast.success(
          t("common.set_location_success", { count: selectedIds.length }),
        )
      }

      onOpenChange(false)
      onSuccess?.()
      resetState()
    } catch (error) {
      console.error("Batch set location failed:", error)
      toast.error(t("common.action_failed"))
    } finally {
      setIsApplying(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isApplying) {
          onOpenChange(nextOpen)
          if (!nextOpen) resetState()
        }
      }}
    >
      <DialogContent className="sm:max-w-[500px] rounded-3xl border-none shadow-2xl bg-card border border-muted/20 p-0 overflow-hidden flex flex-col max-h-[calc(100svh-2rem)]">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-muted/50 bg-muted/20 shrink-0">
          <div>
            <DialogTitle className="text-2xl font-medium tracking-tight">
              {t("common.set_torrent_location", "Change Data Location")}
            </DialogTitle>
            <DialogDescription className="text-base font-medium opacity-70">
              {t("common.set_torrent_location_desc", {
                count: selectedIds.length,
              })}
            </DialogDescription>
          </div>
        </DialogHeader>

        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          <div className="space-y-2">
            <label
              htmlFor="batch-target-location"
              className="text-xs font-bold text-muted-foreground uppercase tracking-widest px-1 flex items-center gap-2"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              {t("common.new_directory", "New Download Directory")}
            </label>
            <LocationInput
              id="batch-target-location"
              value={location}
              onChange={setLocation}
              placeholder="/downloads/new-path"
              className="h-12 rounded-2xl bg-muted/30 border-none focus-visible:ring-2 focus-visible:ring-primary/20 font-medium text-sm"
              disabled={isApplying}
              menuClassName="w-[300px] sm:w-[400px]"
            />
          </div>

          <div className="space-y-3">
            <button
              type="button"
              role="checkbox"
              aria-checked={moveData}
              disabled={isApplying}
              onClick={() => setMoveData((prev) => !prev)}
              className={cn(
                "w-full flex items-center gap-3 p-4 rounded-2xl bg-muted/30 border border-muted/50 transition-colors text-left",
                isApplying
                  ? "opacity-50 cursor-not-allowed"
                  : "cursor-pointer hover:bg-muted/50",
              )}
            >
              <div
                className={cn(
                  "h-5 w-5 rounded flex items-center justify-center transition-colors shrink-0",
                  moveData
                    ? "bg-primary text-primary-foreground"
                    : "border-2 border-muted-foreground/30",
                )}
              >
                {moveData && <Check className="h-3.5 w-3.5" />}
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-medium">
                  {t("common.move_data", "Move existing data")}
                </span>
                <span className="text-xs text-muted-foreground">
                  {t(
                    "common.set_location_move_desc",
                    "Move files to the new directory. Uncheck to only change the path.",
                  )}
                </span>
              </div>
            </button>

            <button
              type="button"
              role="checkbox"
              aria-checked={verifyAfter}
              disabled={isApplying}
              onClick={() => setVerifyAfter((prev) => !prev)}
              className={cn(
                "w-full flex items-center gap-3 p-4 rounded-2xl bg-muted/30 border border-muted/50 transition-colors text-left",
                isApplying
                  ? "opacity-50 cursor-not-allowed"
                  : "cursor-pointer hover:bg-muted/50",
              )}
            >
              <div
                className={cn(
                  "h-5 w-5 rounded flex items-center justify-center transition-colors shrink-0",
                  verifyAfter
                    ? "bg-primary text-primary-foreground"
                    : "border-2 border-muted-foreground/30",
                )}
              >
                {verifyAfter && <Check className="h-3.5 w-3.5" />}
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-medium">
                  {t(
                    "common.verify_after_move",
                    "Verify after changing location",
                  )}
                </span>
                <span className="text-xs text-muted-foreground">
                  {t(
                    "common.verify_after_move_desc",
                    "Automatically start local data verification after updating the directory.",
                  )}
                </span>
              </div>
            </button>
          </div>
        </div>

        <DialogFooter className="p-6 bg-muted/10 border-t border-muted/50 shrink-0">
          <Button
            className="w-full h-12 rounded-2xl font-medium tracking-widest uppercase transition-all shadow-lg shadow-primary/20 bg-primary hover:scale-[1.01] active:scale-[0.99] text-xs"
            onClick={handleApply}
            disabled={isApplying || !location.trim() || selectedIds.length === 0}
          >
            {isApplying ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <ListCheck className="h-4 w-4 mr-2" />
                {t("common.set_location_confirm", {
                  count: selectedIds.length,
                })}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
