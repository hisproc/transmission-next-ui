import { expect, test } from "vitest"

import {
  buildFilePriorityArgs,
  buildFileSelectionArgs,
  createSelectableTorrentFiles,
  getFilePriorities,
  getWantedFileIndexes,
} from "./torrent-file-selection"

test("maps torrent files to stable Transmission indexes", () => {
  expect(
    createSelectableTorrentFiles([
      { name: "one", length: 10, bytesCompleted: 4 },
      { name: "two", length: 20, bytesCompleted: 20 },
    ]),
  ).toEqual([
    { index: 0, name: "one", length: 10, bytesCompleted: 4 },
    { index: 1, name: "two", length: 20, bytesCompleted: 20 },
  ])
})

test("defaults files without fileStats to wanted", () => {
  expect(
    getWantedFileIndexes(3, [
      { bytesCompleted: 0, wanted: true, priority: 0 },
      { bytesCompleted: 0, wanted: false, priority: 0 },
    ]),
  ).toEqual([0, 2])
})

test("builds complete wanted and unwanted index lists", () => {
  expect(buildFileSelectionArgs(4, [0, 3])).toEqual({
    "files-wanted": [0, 3],
    "files-unwanted": [1, 2],
  })
})

test("omits files-wanted when deselecting every file", () => {
  expect(buildFileSelectionArgs(3, [])).toStrictEqual({
    "files-unwanted": [0, 1, 2],
  })
})

test("omits files-unwanted when selecting every file", () => {
  expect(buildFileSelectionArgs(3, [0, 1, 2])).toStrictEqual({
    "files-wanted": [0, 1, 2],
  })
})

test("sends no file selection arguments without metadata", () => {
  expect(buildFileSelectionArgs(0, [])).toStrictEqual({})
})

test("extracts and normalizes file priorities from fileStats", () => {
  expect(
    getFilePriorities(4, [
      { bytesCompleted: 0, wanted: true, priority: 1 },
      { bytesCompleted: 0, wanted: true, priority: -1 },
      { bytesCompleted: 0, wanted: true, priority: 0 },
    ]),
  ).toEqual({
    0: 1,
    1: -1,
    2: 0,
    3: 0,
  })
})

test("builds file priority RPC args without empty arrays", () => {
  expect(buildFilePriorityArgs(3, { 0: 1, 1: 0, 2: -1 })).toEqual({
    "priority-high": [0],
    "priority-normal": [1],
    "priority-low": [2],
  })

  expect(buildFilePriorityArgs(2, { 0: 1, 1: 1 })).toEqual({
    "priority-high": [0, 1],
  })

  expect(buildFilePriorityArgs(2, { 0: 0, 1: 0 }, { omitNormal: true })).toEqual(
    {},
  )
})
