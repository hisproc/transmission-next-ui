import type { ReactElement } from "react"
import { ContextMenu } from "radix-ui"
import { Pencil, Play, Pause, Trash2, ShieldCheck, Radio } from "lucide-react"
import { useI18n } from "@/lib/i18n-context"
import type { Torrent } from "@/lib/rpc-types"
import type { BatchTorrentAction, SingleTorrentAction } from "@/lib/torrent-actions"

interface TorrentContextMenuProps {
  torrent: Pick<Torrent, "id" | "name" | "status">
  selectedIds: number[]
  onEdit: () => void
  onSingleAction: (id: number, action: SingleTorrentAction) => void
  onBatchAction: (action: BatchTorrentAction) => void
  children: ReactElement
}

const itemClassName = "flex cursor-pointer select-none items-center gap-2 rounded-lg px-3 py-2 text-sm outline-none focus:bg-muted [&_svg]:size-4 [&_svg]:shrink-0"
const separatorClassName = "my-1 h-px bg-border"

export function TorrentContextMenu({ torrent, selectedIds, onEdit, onSingleAction, onBatchAction, children }: TorrentContextMenuProps) {
  const { t } = useI18n()
  const showBatchActions = selectedIds.length > 1 && selectedIds.includes(torrent.id)

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>{children}</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content collisionPadding={8} className="z-50 min-w-52 max-w-[calc(100vw-1rem)] max-h-(--radix-context-menu-content-available-height) overflow-y-auto rounded-xl border border-muted/50 bg-card/95 p-1 text-foreground shadow-xl backdrop-blur-xl">
          <ContextMenu.Label className="max-w-64 truncate px-3 py-2 text-xs text-muted-foreground">{torrent.name}</ContextMenu.Label>
          <ContextMenu.Item className={itemClassName} onSelect={onEdit}>
            <Pencil />{t("common.edit")}
          </ContextMenu.Item>
          <ContextMenu.Item className={itemClassName} onSelect={() => onSingleAction(torrent.id, torrent.status === 0 ? "start" : "stop")}>
            {torrent.status === 0 ? <Play /> : <Pause />}
            {t(torrent.status === 0 ? "common.resume" : "common.pause")}
          </ContextMenu.Item>
          <ContextMenu.Item className={`${itemClassName} text-destructive focus:bg-destructive/10`} onSelect={() => onSingleAction(torrent.id, "remove")}>
            <Trash2 />{t("common.remove")}
          </ContextMenu.Item>
          {showBatchActions && (
            <>
              <ContextMenu.Separator className={separatorClassName} />
              <ContextMenu.Label className="px-3 py-2 text-xs text-muted-foreground">{t("common.selected")} ({selectedIds.length})</ContextMenu.Label>
              <ContextMenu.Item className={itemClassName} onSelect={() => onBatchAction("start")}><Play />{t("common.resume")}</ContextMenu.Item>
              <ContextMenu.Item className={itemClassName} onSelect={() => onBatchAction("stop")}><Pause />{t("common.pause")}</ContextMenu.Item>
              <ContextMenu.Item className={itemClassName} onSelect={() => onBatchAction("verify")}><ShieldCheck />{t("common.verify")}</ContextMenu.Item>
              <ContextMenu.Item className={itemClassName} onSelect={() => onBatchAction("reannounce")}><Radio />{t("common.reannounce")}</ContextMenu.Item>
              <ContextMenu.Item className={`${itemClassName} text-destructive focus:bg-destructive/10`} onSelect={() => onBatchAction("remove")}><Trash2 />{t("common.remove")}</ContextMenu.Item>
            </>
          )}
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
