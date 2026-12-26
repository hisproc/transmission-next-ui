import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, test, vi } from "vitest"

import { I18nProvider } from "@/lib/i18n-context"
import { AddTorrentDialog } from "./add-torrent-dialog"

const rpcMock = vi.hoisted(() => ({
  addTorrent: vi.fn(),
  getSession: vi.fn(),
}))

const parseTorrentMetainfoMock = vi.hoisted(() => vi.fn())
const toastMock = vi.hoisted(() => ({
  error: vi.fn(),
  success: vi.fn(),
}))

vi.mock("@/lib/rpc-client", () => ({ rpc: rpcMock }))
vi.mock("sonner", () => ({ toast: toastMock }))

vi.mock("@/lib/torrent-metainfo", () => ({
  parseTorrentMetainfo: parseTorrentMetainfoMock,
}))

vi.mock("@/components/location-input", () => ({
  LocationInput: ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
    <input value={value} onChange={(event) => onChange(event.target.value)} />
  ),
}))

vi.mock("@/components/ui/dialog", async () => {
  const React = await import("react")
  const DialogContext = React.createContext<((open: boolean) => void) | undefined>(undefined)

  return {
    Dialog: ({
      children,
      onOpenChange,
    }: {
      children: React.ReactNode
      onOpenChange?: (open: boolean) => void
    }) => (
      <DialogContext.Provider value={onOpenChange}>
        <div>{children}</div>
      </DialogContext.Provider>
    ),
    DialogTrigger: ({ children }: { children: React.ReactNode }) => {
      const onOpenChange = React.useContext(DialogContext)
      return <div onClick={() => onOpenChange?.(true)}>{children}</div>
    },
    DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    DialogTitle: ({ children }: { children: React.ReactNode }) => <h1>{children}</h1>,
    DialogDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
    DialogFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  }
})

describe("AddTorrentDialog file selection", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    rpcMock.addTorrent.mockResolvedValue({})
    rpcMock.getSession.mockResolvedValue({ "start-added-torrents": true })
    parseTorrentMetainfoMock.mockReturnValue({
      name: "Bundle",
      files: [
        { index: 0, path: "Bundle/video.mkv", length: 2048 },
        { index: 1, path: "Bundle/sample.txt", length: 128 },
      ],
    })
  })

  test("sends deselected file indexes as files-unwanted", async () => {
    const user = userEvent.setup()
    const { container } = render(
      <I18nProvider>
        <AddTorrentDialog>
          <button type="button">Open</button>
        </AddTorrentDialog>
      </I18nProvider>,
    )

    const torrent = new File([new Uint8Array([100, 101])], "bundle.torrent", {
      type: "application/x-bittorrent",
    })
    Object.defineProperty(torrent, "arrayBuffer", {
      value: vi.fn().mockResolvedValue(new ArrayBuffer(2)),
    })

    const input = container.querySelector<HTMLInputElement>('input[type="file"]')
    expect(input).not.toBeNull()
    await user.upload(input!, torrent)

    const sample = await screen.findByRole("checkbox", { name: /sample\.txt/ })
    await user.click(sample)
    expect(sample).toHaveAttribute("aria-checked", "false")

    await user.click(screen.getByRole("button", { name: "Add Torrent" }))

    await waitFor(() => {
      expect(rpcMock.addTorrent).toHaveBeenCalledWith(
        expect.objectContaining({
          "files-unwanted": [1],
          paused: false,
        }),
      )
    })
  })

  test("keeps the original direct-add flow for remote links", async () => {
    const user = userEvent.setup()
    render(
      <I18nProvider>
        <AddTorrentDialog>
          <button type="button">Open</button>
        </AddTorrentDialog>
      </I18nProvider>,
    )

    await user.type(
      await screen.findByPlaceholderText(/Paste magnet links/),
      "https://tracker.example/download?id=2",
    )
    await user.click(screen.getByRole("button", { name: "Add Torrent" }))

    await waitFor(() => {
      expect(rpcMock.addTorrent).toHaveBeenCalledWith(
        expect.objectContaining({
          filename: "https://tracker.example/download?id=2",
          paused: false,
        }),
      )
    })
  })

  test("tracks uploads independently without crypto.randomUUID", async () => {
    vi.spyOn(crypto as { randomUUID: unknown }, "randomUUID", "get")
      .mockReturnValue(undefined)
    const user = userEvent.setup()
    const { container } = render(
      <I18nProvider>
        <AddTorrentDialog>
          <button type="button">Open</button>
        </AddTorrentDialog>
      </I18nProvider>,
    )
    const torrents = ["first", "second", "third"].map((name) => {
      const file = new File([new Uint8Array([100, 101])], `${name}.torrent`)
      Object.defineProperty(file, "arrayBuffer", {
        value: vi.fn().mockResolvedValue(new ArrayBuffer(2)),
      })
      return file
    })
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!

    await user.upload(input, torrents.slice(0, 2))
    await waitFor(() => {
      expect(screen.getAllByRole("checkbox", { name: /sample\.txt/ })).toHaveLength(2)
    })
    await user.click(screen.getAllByRole("checkbox", { name: /sample\.txt/ })[0])
    expect(screen.getAllByRole("checkbox", { name: /sample\.txt/ })[1])
      .toHaveAttribute("aria-checked", "true")

    await user.click(screen.getAllByTitle("Remove")[0])
    expect(screen.queryByText("first.torrent")).not.toBeInTheDocument()
    expect(screen.getByText("second.torrent")).toBeInTheDocument()

    await user.upload(input, torrents[2])
    await waitFor(() => {
      expect(screen.getAllByRole("checkbox", { name: /sample\.txt/ })).toHaveLength(2)
    })
    await user.click(screen.getAllByTitle("Remove")[0])
    expect(screen.queryByText("second.torrent")).not.toBeInTheDocument()
    expect(screen.getByText("third.torrent")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Add Torrent" }))
    await waitFor(() => {
      expect(rpcMock.addTorrent).toHaveBeenCalledTimes(1)
    })
    expect(rpcMock.addTorrent).toHaveBeenCalledWith(
      expect.objectContaining({ metainfo: expect.any(String), paused: false }),
    )
  })

  test("falls back to direct file add when local metainfo parsing fails", async () => {
    parseTorrentMetainfoMock.mockImplementation(() => {
      throw new Error("unsupported torrent metadata")
    })
    const user = userEvent.setup()
    const { container } = render(
      <I18nProvider>
        <AddTorrentDialog>
          <button type="button">Open</button>
        </AddTorrentDialog>
      </I18nProvider>,
    )

    const torrent = new File([new Uint8Array([100, 101])], "legacy.torrent", {
      type: "application/x-bittorrent",
    })
    Object.defineProperty(torrent, "arrayBuffer", {
      value: vi.fn().mockResolvedValue(new ArrayBuffer(2)),
    })

    const input = container.querySelector<HTMLInputElement>('input[type="file"]')
    expect(input).not.toBeNull()
    await user.upload(input!, torrent)

    expect(await screen.findByText("legacy.torrent")).toBeInTheDocument()
    expect(
      screen.queryByText("Unable to read this torrent file"),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Add Torrent" }))

    await waitFor(() => {
      expect(rpcMock.addTorrent).toHaveBeenCalledWith(
        expect.objectContaining({
          metainfo: expect.any(String),
          paused: false,
        }),
      )
    })
    expect(rpcMock.addTorrent.mock.calls[0][0]).not.toHaveProperty(
      "files-unwanted",
    )
  })

  test("shows feedback when selected files do not use the .torrent extension", async () => {
    const { container } = render(
      <I18nProvider>
        <AddTorrentDialog>
          <button type="button">Open</button>
        </AddTorrentDialog>
      </I18nProvider>,
    )

    const notTorrent = new File([new Uint8Array([100, 101])], "download", {
      type: "application/octet-stream",
    })

    const input = container.querySelector<HTMLInputElement>('input[type="file"]')
    expect(input).not.toBeNull()
    fireEvent.change(input!, { target: { files: [notTorrent] } })

    expect(toastMock.error).toHaveBeenCalledWith("Please select a .torrent file")
    expect(screen.queryByText("download")).not.toBeInTheDocument()
    expect(parseTorrentMetainfoMock).not.toHaveBeenCalled()
  })

  test("defaults start immediately to false when start-added-torrents is disabled", async () => {
    rpcMock.getSession.mockResolvedValue({ "start-added-torrents": false })
    const user = userEvent.setup()
    render(
      <I18nProvider>
        <AddTorrentDialog>
          <button type="button">Open</button>
        </AddTorrentDialog>
      </I18nProvider>,
    )

    await user.click(screen.getByRole("button", { name: "Open" }))
    await waitFor(() => {
      expect(rpcMock.getSession).toHaveBeenCalledTimes(1)
    })

    await user.type(
      await screen.findByPlaceholderText(/Paste magnet links/),
      "magnet:?xt=urn:btih:123456",
    )
    await user.click(screen.getByRole("button", { name: "Add Torrent" }))

    await waitFor(() => {
      expect(rpcMock.addTorrent).toHaveBeenCalledWith(
        expect.objectContaining({
          filename: "magnet:?xt=urn:btih:123456",
          paused: true,
        }),
      )
    })
  })

  test("allows manually enabling start immediately even when start-added-torrents is disabled", async () => {
    rpcMock.getSession.mockResolvedValue({ "start-added-torrents": false })
    const user = userEvent.setup()
    render(
      <I18nProvider>
        <AddTorrentDialog>
          <button type="button">Open</button>
        </AddTorrentDialog>
      </I18nProvider>,
    )

    await user.click(screen.getByRole("button", { name: "Open" }))
    await waitFor(() => {
      expect(rpcMock.getSession).toHaveBeenCalledTimes(1)
    })

    await user.click(screen.getByText("Start immediately"))
    await user.type(
      await screen.findByPlaceholderText(/Paste magnet links/),
      "magnet:?xt=urn:btih:654321",
    )
    await user.click(screen.getByRole("button", { name: "Add Torrent" }))

    await waitFor(() => {
      expect(rpcMock.addTorrent).toHaveBeenCalledWith(
        expect.objectContaining({
          filename: "magnet:?xt=urn:btih:654321",
          paused: false,
        }),
      )
    })
  })

  test("sends per-file priorities when adding a torrent", async () => {
    const user = userEvent.setup()
    const { container } = render(
      <I18nProvider>
        <AddTorrentDialog>
          <button type="button">Open</button>
        </AddTorrentDialog>
      </I18nProvider>,
    )

    const torrent = new File([new Uint8Array([100, 101])], "bundle.torrent", {
      type: "application/x-bittorrent",
    })
    Object.defineProperty(torrent, "arrayBuffer", {
      value: vi.fn().mockResolvedValue(new ArrayBuffer(2)),
    })

    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
    await user.upload(input, torrent)

    const highBtn = await screen.findByRole("button", {
      name: "Bundle/video.mkv Priority: High",
    })
    await user.click(highBtn)

    const lowBtn = screen.getByRole("button", {
      name: "Bundle/sample.txt Priority: Low",
    })
    await user.click(lowBtn)

    await user.click(screen.getByRole("button", { name: "Add Torrent" }))

    await waitFor(() => {
      expect(rpcMock.addTorrent).toHaveBeenCalledWith(
        expect.objectContaining({
          "priority-high": [0],
          "priority-low": [1],
        }),
      )
    })
    expect(rpcMock.addTorrent.mock.calls[0][0]).not.toHaveProperty(
      "priority-normal",
    )
  })
})
