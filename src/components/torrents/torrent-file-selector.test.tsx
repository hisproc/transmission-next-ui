import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, test, vi } from "vitest"

import { I18nProvider } from "@/lib/i18n-context"
import { TorrentFileSelector } from "./torrent-file-selector"

const files = [
  { index: 0, name: "bundle/video.mkv", length: 2048, bytesCompleted: 1024 },
  { index: 1, name: "bundle/sample.txt", length: 128, bytesCompleted: 0 },
]

test("toggles individual files and all files", async () => {
  const onSelectionChange = vi.fn()
  const user = userEvent.setup()
  const { rerender } = render(
    <I18nProvider>
      <TorrentFileSelector
        files={files}
        selectedFileIndexes={[0, 1]}
        onSelectionChange={onSelectionChange}
      />
    </I18nProvider>,
  )

  await user.click(screen.getByRole("checkbox", { name: /sample\.txt/ }))
  expect(onSelectionChange).toHaveBeenLastCalledWith([0])

  rerender(
    <I18nProvider>
      <TorrentFileSelector
        files={files}
        selectedFileIndexes={[0]}
        onSelectionChange={onSelectionChange}
      />
    </I18nProvider>,
  )
  await user.click(screen.getByRole("checkbox", { name: /Select all/ }))
  expect(onSelectionChange).toHaveBeenLastCalledWith([0, 1])
})

test("updates single-file and batch priorities", async () => {
  const onFilePriorityChange = vi.fn()
  const user = userEvent.setup()
  render(
    <I18nProvider>
      <TorrentFileSelector
        files={files}
        selectedFileIndexes={[0, 1]}
        onSelectionChange={vi.fn()}
        filePriorities={{ 0: 0, 1: 0 }}
        onFilePriorityChange={onFilePriorityChange}
      />
    </I18nProvider>,
  )

  await user.click(
    screen.getByRole("button", { name: "bundle/video.mkv Priority: High" }),
  )
  expect(onFilePriorityChange).toHaveBeenLastCalledWith([0], 1)

  await user.click(screen.getByRole("button", { name: "Priority: Low" }))
  expect(onFilePriorityChange).toHaveBeenLastCalledWith([0, 1], -1)
})

test("renders read-only mode without checkboxes or editable controls", () => {
  render(
    <I18nProvider>
      <TorrentFileSelector
        files={files}
        selectedFileIndexes={[0, 1]}
        onSelectionChange={vi.fn()}
        filePriorities={{ 0: 1, 1: -1 }}
        readOnly
      />
    </I18nProvider>,
  )

  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument()
  expect(screen.queryByRole("button")).not.toBeInTheDocument()
  expect(screen.getByText("High")).toBeInTheDocument()
  expect(screen.getByText("Low")).toBeInTheDocument()
})
