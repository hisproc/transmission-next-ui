import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, test, vi } from "vitest"
import { I18nProvider } from "@/lib/i18n-context"
import { TorrentContextMenu } from "./torrent-context-menu"

function openMenu(selectedIds: number[], status = 6) {
  const onEdit = vi.fn()
  const onSingleAction = vi.fn()
  const onBatchAction = vi.fn()
  render(
    <I18nProvider>
      <TorrentContextMenu
        torrent={{ id: 7, name: "Ubuntu ISO", status }}
        selectedIds={selectedIds}
        onEdit={onEdit}
        onSingleAction={onSingleAction}
        onBatchAction={onBatchAction}
      >
        <button>Ubuntu ISO</button>
      </TorrentContextMenu>
    </I18nProvider>
  )
  fireEvent.contextMenu(screen.getByRole("button"), { button: 2, clientX: 100, clientY: 100 })
  return { onEdit, onSingleAction, onBatchAction }
}

test("right-clicking an unselected torrent only offers actions for that torrent", async () => {
  const { onSingleAction, onBatchAction } = openMenu([1, 2])
  expect(screen.getAllByRole("menuitem")).toHaveLength(3)
  await userEvent.click(screen.getByRole("menuitem", { name: /^Remove$/ }))
  expect(onSingleAction).toHaveBeenCalledExactlyOnceWith(7, "remove")
  expect(onBatchAction).not.toHaveBeenCalled()
})

test("selected torrents expose a separate batch removal action", async () => {
  const { onSingleAction, onBatchAction } = openMenu([7, 8])
  expect(screen.getByText("Selected (2)")).toBeInTheDocument()
  const removeItems = screen.getAllByRole("menuitem", { name: /^Remove$/ })
  await userEvent.click(removeItems[1])
  expect(onBatchAction).toHaveBeenCalledExactlyOnceWith("remove")
  expect(onSingleAction).not.toHaveBeenCalled()
})

test("single removal stays scoped to the clicked torrent even during multi-selection", async () => {
  const { onSingleAction, onBatchAction } = openMenu([7, 8])
  await userEvent.click(screen.getAllByRole("menuitem", { name: /^Remove$/ })[0])
  expect(onSingleAction).toHaveBeenCalledExactlyOnceWith(7, "remove")
  expect(onBatchAction).not.toHaveBeenCalled()
})

test("a stopped torrent offers resume and edit without triggering batch actions", async () => {
  const { onSingleAction, onBatchAction } = openMenu([], 0)
  await userEvent.click(screen.getByRole("menuitem", { name: /^Resume$/ }))
  expect(onSingleAction).toHaveBeenCalledExactlyOnceWith(7, "start")
  expect(onBatchAction).not.toHaveBeenCalled()
})

test("editing opens the existing editor without performing a torrent action", async () => {
  const { onEdit, onSingleAction, onBatchAction } = openMenu([])
  await userEvent.click(screen.getByRole("menuitem", { name: /^Edit$/ }))
  expect(onEdit).toHaveBeenCalledOnce()
  expect(onSingleAction).not.toHaveBeenCalled()
  expect(onBatchAction).not.toHaveBeenCalled()
})
