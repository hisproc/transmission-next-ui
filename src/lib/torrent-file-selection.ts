import type { TorrentFile, TorrentFileStat } from "./rpc-types"

export type FilePriority = -1 | 0 | 1
export type FilePriorityMap = Record<number, FilePriority>

export interface SelectableTorrentFile {
  index: number
  name: string
  length: number
  bytesCompleted: number
}

export function normalizeFilePriority(priority?: number): FilePriority {
  if (typeof priority !== "number" || Number.isNaN(priority)) return 0
  if (priority > 0) return 1
  if (priority < 0) return -1
  return 0
}

export function createSelectableTorrentFiles(
  files: TorrentFile[] = [],
): SelectableTorrentFile[] {
  return files.map((file, index) => ({ ...file, index }))
}

export function getWantedFileIndexes(
  fileCount: number,
  fileStats?: TorrentFileStat[],
): number[] {
  return Array.from({ length: fileCount }, (_, index) => index).filter(
    (index) => fileStats?.[index]?.wanted !== false,
  )
}

export function getFilePriorities(
  fileCount: number,
  fileStats?: TorrentFileStat[],
): FilePriorityMap {
  const priorities: FilePriorityMap = {}
  for (let index = 0; index < fileCount; index++) {
    priorities[index] = normalizeFilePriority(fileStats?.[index]?.priority)
  }
  return priorities
}

export function buildFileSelectionArgs(
  fileCount: number,
  selectedFileIndexes: number[],
): { "files-wanted"?: number[]; "files-unwanted"?: number[] } {
  const selected = new Set(selectedFileIndexes)
  const wanted: number[] = []
  const unwanted: number[] = []
  for (let index = 0; index < fileCount; index++) {
    if (selected.has(index)) wanted.push(index)
    else unwanted.push(index)
  }

  // Transmission treats an empty index list as "all files".
  return {
    ...(wanted.length > 0 && { "files-wanted": wanted }),
    ...(unwanted.length > 0 && { "files-unwanted": unwanted }),
  }
}

export function buildFilePriorityArgs(
  fileCount: number,
  filePriorities: FilePriorityMap,
  options?: { omitNormal?: boolean },
): {
  "priority-high"?: number[]
  "priority-normal"?: number[]
  "priority-low"?: number[]
} {
  const high: number[] = []
  const normal: number[] = []
  const low: number[] = []

  for (let index = 0; index < fileCount; index++) {
    const priority = normalizeFilePriority(filePriorities[index])
    if (priority === 1) high.push(index)
    else if (priority === -1) low.push(index)
    else normal.push(index)
  }

  // Transmission RPC treats empty priority arrays as "all files", so only
  // include keys with at least one file index.
  const args: {
    "priority-high"?: number[]
    "priority-normal"?: number[]
    "priority-low"?: number[]
  } = {}

  if (high.length > 0) args["priority-high"] = high
  if (!options?.omitNormal && normal.length > 0) args["priority-normal"] = normal
  if (low.length > 0) args["priority-low"] = low

  return args
}
