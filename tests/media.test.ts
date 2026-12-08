import { describe, it, expect, vi, beforeEach } from "vitest"
import { WhatsApp } from "../src/client.js"
import { WhatsAppError } from "../src/errors.js"
import { ValidationError } from "../src/validate.js"

const PHONE_ID = "123456789"
const TOKEN = "test-token"
const API_VERSION = "v25.0"
const BASE_URL = `https://graph.facebook.com/${API_VERSION}`

function createClient() {
  return new WhatsApp({ phoneNumberId: PHONE_ID, accessToken: TOKEN })
}

function mockFetch(responseBody: any, status = 200) {
  const mock = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(responseBody),
    headers: new Headers({ "content-type": "application/json" }),
  })
  globalThis.fetch = mock
  return mock
}

function parseFetchUrl(mock: ReturnType<typeof vi.fn>): string {
  return mock.mock.calls[0][0]
}

describe("Media Management", () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  // ── uploadMedia ──

  it.each([
    "audio/aac",
    "audio/amr",
    "audio/mpeg",
    "audio/mp4",
    "audio/ogg; codecs=opus",
    "image/jpeg",
    "image/png",
    "image/webp",
    "video/mp4",
    "video/3gpp",
    "text/plain",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ])("should upload %s with matching MIME in FormData", async (mimeType) => {
    const mock = mockFetch({ id: "media-id-456" })
    const client = createClient()

    const data = new Uint8Array([0x89, 0x50, 0x4e, 0x47])
    const result = await client.uploadMedia(data, mimeType)

    expect(parseFetchUrl(mock)).toBe(`${BASE_URL}/${PHONE_ID}/media`)
    expect(mock.mock.calls[0][1].method).toBe("POST")
    const body: FormData = mock.mock.calls[0][1].body
    expect(body).toBeInstanceOf(FormData)
    expect(body.get("messaging_product")).toBe("whatsapp")
    expect(body.get("type")).toBe(mimeType)
    expect(body.get("file")).toMatchObject({ type: mimeType, size: data.byteLength })
    expect(mock.mock.calls[0][1].headers).not.toHaveProperty("Content-Type")
    expect(result).toEqual({ id: "media-id-456" })
  })

  it.each(["", "application/octet-stream", "audio/ogg; codecs=opus"])(
    "should use the explicit upload MIME and preserve Blob bytes (original MIME %j)",
    async (originalMime) => {
      const mock = mockFetch({ id: "media-id-456" })
      const bytes = new Uint8Array([0x4f, 0x67, 0x67, 0x53])
      const mimeType = "audio/ogg; codecs=opus"

      await createClient().uploadMedia(new Blob([bytes], { type: originalMime }), mimeType)

      const body: FormData = mock.mock.calls[0][1].body
      const file = body.get("file") as Blob
      expect(body.get("type")).toBe(mimeType)
      expect(file.type).toBe(mimeType)
      expect(new Uint8Array(await file.arrayBuffer())).toEqual(bytes)
    },
  )

  it.each(["", "  ", undefined, "áudio/ogg"])(
    "should preserve the original Blob MIME with validation disabled (requested MIME %j)",
    async (mimeType) => {
      const mock = mockFetch({ id: "media-id-456" })
      const client = createClient()
      const original = new Blob([new Uint8Array([1])], { type: "image/jpeg" })

      await Reflect.apply(client.uploadMedia, client, [original, mimeType])

      const body: FormData = mock.mock.calls[0][1].body
      expect(body.get("type")).toBe(String(mimeType))
      expect(body.get("file")).toMatchObject({ type: original.type })
    },
  )

  it("should forward an empty MIME for byte uploads with validation disabled", async () => {
    const mock = mockFetch({ id: "media-id-456" })

    await createClient().uploadMedia(new Uint8Array([1]), "")

    const body: FormData = mock.mock.calls[0][1].body
    expect(body.get("type")).toBe("")
  })

  it("should upload only the bytes in a Uint8Array subarray", async () => {
    const mock = mockFetch({ id: "media-id-456" })
    const bytes = new Uint8Array([9, 1, 2, 3, 9]).subarray(1, 4)

    await createClient().uploadMedia(bytes, "image/jpeg")

    const body: FormData = mock.mock.calls[0][1].body
    const file = body.get("file") as Blob
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]))
  })

  it("should reject a blank MIME when validation is enabled", async () => {
    const mock = mockFetch({ id: "media-id-456" })
    const client = new WhatsApp({ phoneNumberId: PHONE_ID, accessToken: TOKEN, validate: true })

    await expect(client.uploadMedia(new Uint8Array([1]), " ")).rejects.toThrow(ValidationError)
    expect(mock).not.toHaveBeenCalled()
  })

  // ── getMediaUrl ──

  it("should get media URL with GET request", async () => {
    const mediaInfo = {
      url: "https://lookaside.fbsbx.com/whatsapp/media/123",
      mime_type: "image/jpeg",
      sha256: "abc123",
      file_size: 12345,
      id: "media-id-456",
      messaging_product: "whatsapp",
    }
    const mock = mockFetch(mediaInfo)
    const client = createClient()

    const result = await client.getMediaUrl("media-id-456")

    expect(parseFetchUrl(mock)).toBe(`${BASE_URL}/media-id-456`)
    expect(mock.mock.calls[0][1].method).toBe("GET")
    expect(result).toEqual(mediaInfo)
  })

  // ── downloadMedia ──

  it("should download media from direct URL with Authorization header", async () => {
    const binaryData = new Uint8Array([0x89, 0x50, 0x4e, 0x47])
    const mock = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: () => Promise.resolve(binaryData.buffer),
    })
    globalThis.fetch = mock

    const client = createClient()
    const mediaUrl = "https://lookaside.fbsbx.com/whatsapp/media/123"

    const result = await client.downloadMedia(mediaUrl)

    // Should call the direct URL (not Graph API)
    expect(mock.mock.calls[0][0]).toBe(mediaUrl)
    expect(mock.mock.calls[0][1].headers.Authorization).toBe(`Bearer ${TOKEN}`)
    expect(result).toBeInstanceOf(Uint8Array)
    expect(result.length).toBe(4)
  })

  it("should throw WhatsAppError on download failure", async () => {
    const mock = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
    })
    globalThis.fetch = mock

    const client = createClient()

    await expect(
      client.downloadMedia("https://lookaside.fbsbx.com/whatsapp/media/invalid"),
    ).rejects.toThrow(WhatsAppError)

    try {
      await client.downloadMedia("https://lookaside.fbsbx.com/whatsapp/media/invalid")
    } catch (err) {
      expect(err).toBeInstanceOf(WhatsAppError)
      const waErr = err as WhatsAppError
      expect(waErr.httpStatus).toBe(404)
      expect(waErr.message).toContain("Media download failed")
    }
  })

  // ── deleteMedia ──

  it("should delete media with DELETE request", async () => {
    const mock = mockFetch({ success: true })
    const client = createClient()

    await client.deleteMedia("media-id-456")

    expect(parseFetchUrl(mock)).toBe(`${BASE_URL}/media-id-456`)
    expect(mock.mock.calls[0][1].method).toBe("DELETE")
  })
})
