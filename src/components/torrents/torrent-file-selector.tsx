import { Check, Minus } from "lucide-react"

import { formatSize } from "@/lib/formatters"
import { useI18n } from "@/lib/i18n-context"
import {
  normalizeFilePriority,
  type FilePriority,
  type FilePriorityMap,
  type SelectableTorrentFile,
} from "@/lib/torrent-file-selection"
import { cn } from "@/lib/utils"

interface TorrentFileSelectorProps {
  files: SelectableTorrentFile[]
  selectedFileIndexes: number[]
  onSelectionChange: (indexes: number[]) => void
  filePriorities?: FilePriorityMap
  onFilePriorityChange?: (indexes: number[], priority: FilePriority) => void
  showProgress?: boolean
  readOnly?: boolean
  maxHeightClassName?: string
}

const PRIORITY_OPTIONS: Array<{
  value: FilePriority
  key: string
  fallback: string
}> = [
  { value: -1, key: "common.priority_low", fallback: "Low" },
  { value: 0, key: "common.priority_normal", fallback: "Normal" },
  { value: 1, key: "common.priority_high", fallback: "High" },
]

function SelectionCheckbox({ checked }: { checked: boolean | "mixed" }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
        checked
          ? "border-primary bg-primary text-primary-foreground"
          : "border-muted-foreground/40",
      )}
    >
      {checked === true ? (
        <Check className="h-3 w-3" />
      ) : checked === "mixed" ? (
        <Minus className="h-3 w-3" />
      ) : null}
    </span>
  )
}

function PrioritySegmentedControl({
  value,
  onChange,
  disabled = false,
  ariaLabelPrefix,
}: {
  value: FilePriority | null
  onChange: (priority: FilePriority) => void
  disabled?: boolean
  ariaLabelPrefix: string
}) {
  const { t } = useI18n()

  return (
    <div
      role="group"
      aria-label={ariaLabelPrefix}
      className={cn(
        "inline-flex shrink-0 items-center rounded-lg border border-muted/60 bg-muted/30 p-0.5",
        disabled && "opacity-40 pointer-events-none",
      )}
    >
      {PRIORITY_OPTIONS.map((option) => {
        const label = t(option.key, option.fallback)
        const isActive = value === option.value

        return (
          <button
            key={option.value}
            type="button"
            disabled={disabled}
            aria-pressed={isActive}
            aria-label={`${ariaLabelPrefix}: ${label}`}
            className={cn(
              "rounded-lg px-2 py-0.5 text-[10px] md:text-xs font-medium transition-all duration-200 cursor-pointer",
              isActive
                ? option.value === 1
                  ? "bg-amber-500/20 text-amber-700 dark:text-amber-300 shadow-xs"
                  : option.value === -1
                    ? "bg-slate-500/20 text-slate-700 dark:text-slate-300 shadow-xs"
                    : "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
            onClick={() => onChange(option.value)}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}

export function TorrentFileSelector({
  files,
  selectedFileIndexes,
  onSelectionChange,
  filePriorities,
  onFilePriorityChange,
  showProgress = false,
  readOnly = false,
  maxHeightClassName = "max-h-52",
}: TorrentFileSelectorProps) {
  const { t } = useI18n()
  const selected = new Set(selectedFileIndexes)
  const allSelected = files.length > 0 && selected.size === files.length
  const someSelected = selected.size > 0
  const selectedBytes = files.reduce(
    (total, file) => total + (selected.has(file.index) ? file.length : 0),
    0,
  )
  const showPriority = Boolean(filePriorities && (readOnly || onFilePriorityChange))

  const selectedSharedPriority: FilePriority | null = (() => {
    if (!showPriority || selectedFileIndexes.length === 0) return null
    const first = normalizeFilePriority(filePriorities?.[selectedFileIndexes[0]])
    return selectedFileIndexes.every(
      (idx) => normalizeFilePriority(filePriorities?.[idx]) === first,
    )
      ? first
      : null
  })()

  const toggleFile = (index: number) => {
    onSelectionChange(
      selected.has(index)
        ? selectedFileIndexes.filter((fileIndex) => fileIndex !== index)
        : [...selectedFileIndexes, index].sort((a, b) => a - b),
    )
  }

  return (
    <div className="overflow-hidden border-y border-muted/30">
      <div className="flex min-h-11 w-full flex-wrap items-center gap-2 bg-muted/20 px-4 py-1.5">
        <div
          className={cn(
            "flex min-h-8 flex-1 items-center text-left text-xs font-medium",
            !readOnly && "cursor-pointer hover:text-foreground transition-colors",
          )}
          onClick={
            !readOnly
              ? () =>
                  onSelectionChange(
                    allSelected ? [] : files.map((file) => file.index),
                  )
              : undefined
          }
        >
          <div
            aria-hidden={readOnly}
            className={cn(
              "flex shrink-0 items-center overflow-hidden transition-[width,margin,opacity,transform] duration-200 ease-out",
              readOnly
                ? "w-0 mr-0 -translate-x-2 opacity-0 pointer-events-none"
                : "w-4 mr-3 translate-x-0 opacity-100",
            )}
          >
            {!readOnly ? (
              <button
                type="button"
                role="checkbox"
                aria-checked={allSelected ? true : someSelected ? "mixed" : false}
                aria-label={t("common.select_all", "Select all")}
                className="flex h-4 w-4 items-center justify-center cursor-pointer"
                onClick={(event) => {
                  event.stopPropagation()
                  onSelectionChange(
                    allSelected ? [] : files.map((file) => file.index),
                  )
                }}
              >
                <SelectionCheckbox
                  checked={allSelected ? true : someSelected ? "mixed" : false}
                />
              </button>
            ) : (
              <SelectionCheckbox
                checked={allSelected ? true : someSelected ? "mixed" : false}
              />
            )}
          </div>
          <span className="flex-1 text-[10px] md:text-xs font-medium text-muted-foreground">
            {readOnly
              ? t("common.name", "Name")
              : t("common.select_all", "Select all")}
          </span>
          <span className="text-right text-[10px] md:text-xs font-medium text-muted-foreground tabular-nums">
            {selected.size}/{files.length} · {formatSize(selectedBytes)}
          </span>
        </div>

        {showPriority && (
          <div className="flex items-center gap-1.5 pl-1">
            {readOnly ? (
              <span className="px-2 py-0.5 text-[10px] md:text-xs font-medium text-muted-foreground">
                {t("details.priority", "Priority")}
              </span>
            ) : onFilePriorityChange ? (
              <div className="flex items-center gap-1.5 animate-in fade-in duration-200">
                <span className="text-[10px] md:text-xs font-medium text-muted-foreground hidden sm:inline">
                  {t("details.priority", "Priority")}
                </span>
                <PrioritySegmentedControl
                  value={selectedSharedPriority}
                  disabled={selectedFileIndexes.length === 0}
                  ariaLabelPrefix={t("details.priority", "Priority")}
                  onChange={(priority) =>
                    onFilePriorityChange(selectedFileIndexes, priority)
                  }
                />
              </div>
            ) : null}
          </div>
        )}
      </div>

      <div
        className={cn(
          "overflow-y-auto border-t border-muted/20",
          maxHeightClassName,
        )}
      >
        {files.map((file) => {
          const checked = selected.has(file.index)
          const progress =
            file.length > 0
              ? Math.min(100, (file.bytesCompleted / file.length) * 100)
              : 0
          const filePriority = normalizeFilePriority(filePriorities?.[file.index])
          const priorityOption =
            PRIORITY_OPTIONS.find((option) => option.value === filePriority) ??
            PRIORITY_OPTIONS[1]

          return (
            <div
              key={file.index}
              className="flex min-h-11 w-full items-center gap-3 border-b border-muted/20 px-4 py-2.5 last:border-0 hover:bg-muted/30 transition-colors duration-150"
            >
              <div
                className={cn(
                  "flex min-w-0 flex-1 items-center text-left",
                  !readOnly && "cursor-pointer",
                )}
                onClick={!readOnly ? () => toggleFile(file.index) : undefined}
              >
                <div
                  aria-hidden={readOnly}
                  className={cn(
                    "flex shrink-0 items-center overflow-hidden transition-[width,margin,opacity,transform] duration-200 ease-out",
                    readOnly
                      ? "w-0 mr-0 -translate-x-2 opacity-0 pointer-events-none"
                      : "w-4 mr-3 translate-x-0 opacity-100",
                  )}
                >
                  {!readOnly ? (
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      aria-label={file.name}
                      className="flex h-4 w-4 items-center justify-center cursor-pointer"
                      onClick={(event) => {
                        event.stopPropagation()
                        toggleFile(file.index)
                      }}
                    >
                      <SelectionCheckbox checked={checked} />
                    </button>
                  ) : (
                    <SelectionCheckbox checked={checked} />
                  )}
                </div>
                <span
                  className={cn(
                    "min-w-0 flex-1 break-all text-xs font-medium transition-opacity duration-200",
                    !checked && "text-muted-foreground line-through opacity-60",
                  )}
                  title={file.name}
                >
                  {file.name}
                </span>
                <span className="ml-3 w-20 shrink-0 text-right text-[10px] md:text-xs font-medium tabular-nums text-muted-foreground">
                  {formatSize(file.length)}
                </span>
                {showProgress && (
                  <span className="ml-3 flex w-28 shrink-0 items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <span
                        className="block h-full rounded-full bg-primary transition-all duration-300"
                        style={{ width: `${progress}%` }}
                      />
                    </span>
                    <span className="w-11 text-right text-[10px] md:text-xs font-medium tabular-nums">
                      {progress.toFixed(1)}%
                    </span>
                  </span>
                )}
              </div>

              {showPriority && (
                readOnly ? (
                  <span
                    key="priority-readonly"
                    className={cn(
                      "inline-flex shrink-0 items-center rounded-lg px-2 py-0.5 text-[10px] md:text-xs font-medium animate-in fade-in duration-200",
                      !checked
                        ? "bg-muted/30 text-muted-foreground opacity-40"
                        : filePriority === 1
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          : filePriority === -1
                            ? "bg-slate-500/15 text-slate-700 dark:text-slate-300"
                            : "bg-muted/60 text-muted-foreground",
                    )}
                  >
                    {t(priorityOption.key, priorityOption.fallback)}
                  </span>
                ) : onFilePriorityChange ? (
                  <div
                    key="priority-edit"
                    className="animate-in fade-in duration-200"
                  >
                    <PrioritySegmentedControl
                      value={filePriority}
                      disabled={!checked}
                      ariaLabelPrefix={`${file.name} ${t("details.priority", "Priority")}`}
                      onChange={(priority) =>
                        onFilePriorityChange([file.index], priority)
                      }
                    />
                  </div>
                ) : null
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
