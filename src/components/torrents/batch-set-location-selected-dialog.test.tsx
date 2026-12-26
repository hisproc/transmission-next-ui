import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test, vi } from "vitest"

import { I18nProvider } from "@/lib/i18n-context"
import { BatchSetLocationSelectedDialog } from "./batch-set-location-selected-dialog"

const rpcMock = vi.hoisted(() => ({
  setTorrentLocation: vi.fn(),
  verifyTorrents: vi.fn(),
}))

const toastMock = vi.hoisted(() => ({
  error: vi.fn(),
  success: vi.fn(),
}))

vi.mock("@/lib/rpc-client", () => ({ rpc: rpcMock }))
vi.mock("sonner", () => ({ toast: toastMock }))

vi.mock("@/components/location-input", () => ({
  LocationInput: ({
    id,
    value,
    onChange,
    placeholder,
  }: {
    id?: string
    value: string
    onChange: (value: string) => void
    placeholder?: string
  }) => (
    <input
      id={id}
      value={value}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
    />
  ),
}))

vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({
    open,
    children,
  }: {
    open: boolean
    children: React.ReactNode
  }) => (open ? <div>{children}</div> : null),
  DialogContent: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogHeader: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogTitle: ({ children }: { children: React.ReactNode }) => (
    <h1>{children}</h1>
  ),
  DialogDescription: ({ children }: { children: React.ReactNode }) => (
    <p>{children}</p>
  ),
  DialogFooter: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}))

describe("BatchSetLocationSelectedDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    rpcMock.setTorrentLocation.mockResolvedValue({})
    rpcMock.verifyTorrents.mockResolvedValue({})
  })

  test("changes location without moving data or verifying by default", async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const onSuccess = vi.fn()

    render(
      <I18nProvider>
        <BatchSetLocationSelectedDialog
          open
          onOpenChange={onOpenChange}
          selectedIds={[10, 20]}
          onSuccess={onSuccess}
        />
      </I18nProvider>,
    )

    await user.type(
      screen.getByPlaceholderText("/downloads/new-path"),
      "/data/migrated",
    )
    await user.click(screen.getByRole("button", { name: /Apply to 2 Torrents/ }))

    await waitFor(() => {
      expect(rpcMock.setTorrentLocation).toHaveBeenCalledWith(
        [10, 20],
        "/data/migrated",
        false,
      )
    })
    expect(rpcMock.verifyTorrents).not.toHaveBeenCalled()
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onSuccess).toHaveBeenCalledTimes(1)
  })

  test("moves data and triggers verification when both options are checked", async () => {
    const user = userEvent.setup()

    render(
      <I18nProvider>
        <BatchSetLocationSelectedDialog
          open
          onOpenChange={vi.fn()}
          selectedIds={[3, 4, 5]}
        />
      </I18nProvider>,
    )

    await user.type(
      screen.getByPlaceholderText("/downloads/new-path"),
      "/data/movies",
    )
    await user.click(
      screen.getByRole("checkbox", { name: /Move existing data/ }),
    )
    await user.click(
      screen.getByRole("checkbox", { name: /Verify after changing location/ }),
    )
    await user.click(screen.getByRole("button", { name: /Apply to 3 Torrents/ }))

    await waitFor(() => {
      expect(rpcMock.setTorrentLocation).toHaveBeenCalledWith(
        [3, 4, 5],
        "/data/movies",
        true,
      )
      expect(rpcMock.verifyTorrents).toHaveBeenCalledWith([3, 4, 5])
    })
  })
})
