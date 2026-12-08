import { describe, it, expect, vi, beforeEach } from "vitest"
import { WhatsApp } from "../src/client.js"
import { WhatsAppError } from "../src/errors.js"
import { ValidationError } from "../src/validate.js"

const PHONE_ID = "123456789"
const TOKEN = "test-token"
const API_VERSION = "v25.0"
const BASE_URL = `https://graph.facebook.com/${API_VERSION}/${PHONE_ID}/messages`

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

const SUCCESS = {
  messaging_product: "whatsapp",
  contacts: [{ input: "5511999999999", wa_id: "5511999999999" }],
  messages: [{ id: "wamid.test" }],
}

function parseFetchBody(mock: ReturnType<typeof vi.fn>): any {
  const call = mock.mock.calls[0]
  return JSON.parse(call[1].body)
}

function parseFetchHeaders(mock: ReturnType<typeof vi.fn>): Record<string, string> {
  return mock.mock.calls[0][1].headers
}

function parseFetchUrl(mock: ReturnType<typeof vi.fn>): string {
  return mock.mock.calls[0][0]
}

describe("WhatsApp Client", () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  // ── Constructor ──

  it("should use default API version v25.0", () => {
    const client = createClient()
    // wabaId should be undefined when not provided
    expect(client.wabaId).toBeUndefined()
  })

  it("should accept custom API version and wabaId", () => {
    const client = new WhatsApp({
      phoneNumberId: PHONE_ID,
      accessToken: TOKEN,
      apiVersion: "v21.0",
      wabaId: "waba-123",
    })
    expect(client.wabaId).toBe("waba-123")
  })

  // ── sendText ──

  it("should send text message with correct payload", async () => {
    const mock = mockFetch(SUCCESS)
    const client = createClient()

    const result = await client.sendText("5511999999999", "Hello!")

    expect(parseFetchUrl(mock)).toBe(BASE_URL)
    expect(parseFetchHeaders(mock)["Authorization"]).toBe(`Bearer ${TOKEN}`)
    expect(parseFetchHeaders(mock)["Content-Type"]).toBe("application/json")
    expect(parseFetchBody(mock)).toEqual({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: "5511999999999",
      type: "text",
      text: { preview_url: false, body: "Hello!" },
    })
    expect(result).toEqual(SUCCESS)
  })

  it("should send text with previewUrl enabled", async () => {
    const mock = mockFetch(SUCCESS)
    const client = createClient()

    await client.sendText("5511999999999", "Check https://example.com", { previewUrl: true })

    expect(parseFetchBody(mock).text.preview_url).toBe(true)
  })

  it("should send text with replyTo context", async () => {
    const mock = mockFetch(SUCCESS)
    const client = createClient()

    await client.sendText("5511999999999", "Reply!", { replyTo: "wamid.original" })

    const body = parseFetchBody(mock)
    expect(body.context).toEqual({ message_id: "wamid.original" })
  })

  // ── sendImage ──

  it("should send image with URL", async () => {
    const mock = mockFetch(SUCCESS)
    const client = createClient()

    await client.sendImage("5511999999999", { url: "https://example.com/img.jpg" }, "Nice photo")

    const body = parseFetchBody(mock)
    expect(body.type).toBe("image")
    expect(body.image).toEqual({ link: "https://example.com/img.jpg", caption: "Nice photo" })
  })

  it("should send image with media ID", async () => {
    const mock = mockFetch(SUCCESS)
    const client = createClient()

    await client.sendImage("5511999999999", { id: "media-id-123" })

    const body = parseFetchBody(mock)
    expect(body.image).toEqual({ id: "media-id-123" })
  })

  // ── sendAudio ──

  it("should send audio with URL", async () => {
    const mock = mockFetch(SUCCESS)
    const client = createClient()

    await client.sendAudio("5511999999999", { url: "https://example.com/audio.ogg" })

    const body = parseFetchBody(mock)
    expect(body.type).toBe("audio")
    expect(body.audio).toEqual({ link: "https://example.com/audio.ogg" })
  })

  it.each([
    { via: "ID", source: { id: "audio-id" }, audio: { id: "audio-id", voice: true } },
    { via: "link", source: { url: "https://example.com/voice.ogg" }, audio: { link: "https://example.com/voice.ogg", voice: true } },
  ])("should send a voice note by $via", async ({ via, source, audio }) => {
    const mock = mockFetch(SUCCESS)

    await createClient().sendAudio("5511999999999", source, { voice: true })

    expect(parseFetchUrl(mock)).toBe(BASE_URL)
    expect(parseFetchBody(mock), `voice note by ${via}`).toEqual({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: "5511999999999",
      type: "audio",
      audio,
    })
  })

  it.each([undefined, {}, { voice: false }])("should send basic audio by ID with options %j", async (options) => {
    const mock = mockFetch(SUCCESS)

    await createClient().sendAudio("5511999999999", { id: "audio-id" }, options)

    expect(parseFetchBody(mock).audio).toEqual({ id: "audio-id" })
  })

  it("should require boolean true to send a voice note", async () => {
    const mock = mockFetch(SUCCESS)
    const client = createClient()

    await Reflect.apply(client.sendAudio, client, ["5511999999999", { id: "audio-id" }, { voice: "yes" }])

    expect(parseFetchBody(mock).audio).toEqual({ id: "audio-id" })
  })

  // ── sendVideo ──

  it("should send video with caption", async () => {
    const mock = mockFetch(SUCCESS)
    const client = createClient()

    await client.sendVideo("5511999999999", { url: "https://example.com/vid.mp4" }, "Watch this")

    const body = parseFetchBody(mock)
    expect(body.type).toBe("video")
    expect(body.video).toEqual({ link: "https://example.com/vid.mp4", caption: "Watch this" })
  })

  it("should send video without caption", async () => {
    const mock = mockFetch(SUCCESS)
    const client = createClient()

    await client.sendVideo("5511999999999", { id: "video-id" })

    const body = parseFetchBody(mock)
    expect(body.video).toEqual({ id: "video-id" })
  })

  // ── sendDocument ──

  it("should send document with filename and caption", async () => {
    const mock = mockFetch(SUCCESS)
    const client = createClient()

    await client.sendDocument("5511999999999", { url: "https://example.com/doc.pdf" }, "invoice.pdf", "Your invoice")

    const body = parseFetchBody(mock)
    expect(body.type).toBe("document")
    expect(body.document).toEqual({
      link: "https://example.com/doc.pdf",
      filename: "invoice.pdf",
      caption: "Your invoice",
    })
  })

  // ── sendSticker ──

  it("should send sticker with media ID", async () => {
    const mock = mockFetch(SUCCESS)
    const client = createClient()

    await client.sendSticker("5511999999999", { id: "sticker-id" })

    const body = parseFetchBody(mock)
    expect(body.type).toBe("sticker")
    expect(body.sticker).toEqual({ id: "sticker-id" })
  })

  it.each([
    { method: "sendImage", type: "image", link: "http://example.com/media.webp" },
    { method: "sendAudio", type: "audio", link: "https://example.com/media.m4a" },
    { method: "sendVideo", type: "video", link: "https://example.com/media.3gp" },
    { method: "sendDocument", type: "document", link: "https://example.com/media.pdf" },
    { method: "sendSticker", type: "sticker", link: "https://example.com/media.webp" },
  ] as const)("should send $type by link without copying extra source fields", async ({ method, type, link }) => {
    const mock = mockFetch(SUCCESS)
    const client = new WhatsApp({ phoneNumberId: PHONE_ID, accessToken: TOKEN, validate: true })
    const source = { url: link, id: undefined, filename: "unexpected.txt", caption: "Unexpected", mimeType: "text/plain" }

    await client[method]("5511999999999", source)

    expect(parseFetchBody(mock)[type]).toEqual({ link })
  })

  it.each([
    { filename: "invoice.pdf", caption: undefined, fields: { filename: "invoice.pdf" } },
    { filename: undefined, caption: "Invoice", fields: { caption: "Invoice" } },
    { filename: "", caption: "", fields: {} },
  ])("should serialize optional document fields independently ($fields)", async ({ filename, caption, fields }) => {
    const mock = mockFetch(SUCCESS)

    await createClient().sendDocument("5511999999999", { id: "document-id" }, filename, caption)

    expect(parseFetchBody(mock).document).toEqual({ id: "document-id", ...fields })
  })

  it.each(["sendImage", "sendAudio", "sendVideo", "sendDocument", "sendSticker"] as const)(
    "%s should reject simultaneous ID and URL when validation is enabled",
    async (method) => {
      const mock = mockFetch(SUCCESS)
      const client = new WhatsApp({ phoneNumberId: PHONE_ID, accessToken: TOKEN, validate: true })
      const source = { id: "media-id", url: "https://example.com/media" }

      await expect(client[method]("5511999999999", source)).rejects.toThrow(ValidationError)
      expect(mock).not.toHaveBeenCalled()
    },
  )

  it.each([
    { source: {}, reason: "missing ID and URL" },
    { source: { id: " " }, reason: "blank ID" },
    { source: { url: " " }, reason: "blank URL" },
    { source: { url: "/media.ogg" }, reason: "relative URL" },
    { source: { url: "ftp://example.com/media.ogg" }, reason: "non-HTTP URL" },
  ])("should reject $reason when validation is enabled", async ({ source }) => {
    const mock = mockFetch(SUCCESS)
    const client = new WhatsApp({ phoneNumberId: PHONE_ID, accessToken: TOKEN, validate: true })

    await expect(client.sendAudio("5511999999999", source as Parameters<WhatsApp["sendAudio"]>[1]))
      .rejects.toThrow(ValidationError)
    expect(mock).not.toHaveBeenCalled()
  })

  it("should retain link precedence with validation disabled", async () => {
    const mock = mockFetch(SUCCESS)
    const source = { id: "media-id", url: "https://example.com/audio.mp3" }

    await createClient().sendAudio("5511999999999", source)

    expect(parseFetchBody(mock).audio).toEqual({ link: source.url })
  })

  it("should identify an explicitly undefined URL as the invalid media field", async () => {
    const mock = mockFetch(SUCCESS)
    const client = new WhatsApp({ phoneNumberId: PHONE_ID, accessToken: TOKEN, validate: true })
    const source = { id: "media-id", url: undefined }

    await expect(client.sendAudio("5511999999999", source))
      .rejects.toMatchObject({ name: "ValidationError", field: "media.url" })
    expect(mock).not.toHaveBeenCalled()
  })

  it("should forward a 1025-character caption with validation disabled", async () => {
    const mock = mockFetch(SUCCESS)
    const caption = "a".repeat(1025)

    await createClient().sendImage("5511999999999", { id: "media-id" }, caption)

    expect(parseFetchBody(mock).image).toEqual({ id: "media-id", caption })
  })

  it.each([
    { type: "image", send: (client: WhatsApp, caption: string) => client.sendImage("5511999999999", { id: "media-id" }, caption) },
    { type: "video", send: (client: WhatsApp, caption: string) => client.sendVideo("5511999999999", { id: "media-id" }, caption) },
    { type: "document", send: (client: WhatsApp, caption: string) => client.sendDocument("5511999999999", { id: "media-id" }, undefined, caption) },
  ])("should check the documented $type caption limit when validation is enabled", async ({ type, send }) => {
    const mock = mockFetch(SUCCESS)
    const client = new WhatsApp({ phoneNumberId: PHONE_ID, accessToken: TOKEN, validate: true })
    const caption = "🌱".repeat(1024)

    await send(client, caption)
    expect(parseFetchBody(mock)[type]).toEqual({ id: "media-id", caption })
    await expect(send(client, `${caption}x`)).rejects.toMatchObject({ name: "ValidationError", limit: 1024 })
    expect(mock).toHaveBeenCalledTimes(1)
  })

  // ── sendLocation ──

  it("should send location with all fields", async () => {
    const mock = mockFetch(SUCCESS)
    const client = createClient()

    await client.sendLocation("5511999999999", {
      lat: -23.5505,
      lng: -46.6333,
      name: "Sao Paulo",
      address: "Av Paulista, 1000",
    })

    const body = parseFetchBody(mock)
    expect(body.type).toBe("location")
    expect(body.location).toEqual({
      latitude: -23.5505,
      longitude: -46.6333,
      name: "Sao Paulo",
      address: "Av Paulista, 1000",
    })
  })

  // ── sendContacts ──

  it("should send contacts", async () => {
    const mock = mockFetch(SUCCESS)
    const client = createClient()

    const contacts = [{
      name: { formatted_name: "John Doe", first_name: "John" },
      phones: [{ phone: "+5514999999999", type: "CELL" }],
    }]

    await client.sendContacts("5511999999999", contacts)

    const body = parseFetchBody(mock)
    expect(body.type).toBe("contacts")
    expect(body.contacts).toEqual(contacts)
  })

  // ── sendReaction ──

  it("should send reaction emoji", async () => {
    const mock = mockFetch(SUCCESS)
    const client = createClient()

    await client.sendReaction("5511999999999", "wamid.target", "\u{1F44D}")

    const body = parseFetchBody(mock)
    expect(body.type).toBe("reaction")
    expect(body.reaction).toEqual({ message_id: "wamid.target", emoji: "\u{1F44D}" })
  })

  // ── removeReaction ──

  it("should remove reaction with empty emoji", async () => {
    const mock = mockFetch(SUCCESS)
    const client = createClient()

    await client.removeReaction("5511999999999", "wamid.target")

    const body = parseFetchBody(mock)
    expect(body.reaction).toEqual({ message_id: "wamid.target", emoji: "" })
  })

  // ── markAsRead ──

  it("should mark message as read", async () => {
    const mock = mockFetch({ success: true })
    const client = createClient()

    await client.markAsRead("wamid.read-me")

    const body = parseFetchBody(mock)
    expect(body).toEqual({
      messaging_product: "whatsapp",
      status: "read",
      message_id: "wamid.read-me",
    })
  })

  // ── Error Handling ──

  it("should throw WhatsAppError on 400 response", async () => {
    mockFetch({
      error: {
        message: "(#131030) Recipient not in allowed list",
        type: "OAuthException",
        code: 131030,
        error_subcode: 2494010,
        fbtrace_id: "trace123",
      },
    }, 400)
    const client = createClient()

    await expect(client.sendText("bad-number", "Hi")).rejects.toThrow(WhatsAppError)

    try {
      await client.sendText("bad-number", "Hi")
    } catch (err) {
      expect(err).toBeInstanceOf(WhatsAppError)
      const waErr = err as WhatsAppError
      expect(waErr.code).toBe(131030)
      expect(waErr.httpStatus).toBe(400)
    }
  })

  it("should throw WhatsAppError on 500 with empty body", async () => {
    mockFetch({}, 500)
    const client = createClient()

    await expect(client.sendText("5511999999999", "Hi")).rejects.toThrow(WhatsAppError)
  })

  // ── sendButtons ──

  it("should send buttons with header and footer", async () => {
    const mock = mockFetch(SUCCESS)
    const client = createClient()

    await client.sendButtons(
      "5511999999999",
      "Choose an option:",
      [
        { id: "btn_yes", title: "Yes" },
        { id: "btn_no", title: "No" },
      ],
      { header: "Confirm", footer: "Tap a button" },
    )

    const body = parseFetchBody(mock)
    expect(body.type).toBe("interactive")
    expect(body.interactive).toEqual({
      type: "button",
      header: { type: "text", text: "Confirm" },
      body: { text: "Choose an option:" },
      footer: { text: "Tap a button" },
      action: {
        buttons: [
          { type: "reply", reply: { id: "btn_yes", title: "Yes" } },
          { type: "reply", reply: { id: "btn_no", title: "No" } },
        ],
      },
    })
  })

  it("should send buttons without header/footer", async () => {
    const mock = mockFetch(SUCCESS)
    const client = createClient()

    await client.sendButtons("5511999999999", "Pick one", [
      { id: "opt1", title: "Option 1" },
    ])

    const body = parseFetchBody(mock)
    expect(body.interactive.header).toBeUndefined()
    expect(body.interactive.footer).toBeUndefined()
    expect(body.interactive.body.text).toBe("Pick one")
  })

  // ── sendList ──

  it("should send list message", async () => {
    const mock = mockFetch(SUCCESS)
    const client = createClient()

    const sections = [
      {
        title: "Category A",
        rows: [
          { id: "row1", title: "Item 1", description: "First item" },
          { id: "row2", title: "Item 2" },
        ],
      },
    ]

    await client.sendList(
      "5511999999999",
      "Browse our catalog",
      "View Items",
      sections,
      { header: "Catalog", footer: "Scroll to see more" },
    )

    const body = parseFetchBody(mock)
    expect(body.type).toBe("interactive")
    expect(body.interactive).toEqual({
      type: "list",
      header: { type: "text", text: "Catalog" },
      body: { text: "Browse our catalog" },
      footer: { text: "Scroll to see more" },
      action: {
        button: "View Items",
        sections,
      },
    })
  })

  // ── sendCTA ──

  it("should send CTA URL button", async () => {
    const mock = mockFetch(SUCCESS)
    const client = createClient()

    await client.sendCTA(
      "5511999999999",
      "Visit our website",
      { text: "Open Site", url: "https://example.com" },
      { footer: "Powered by us" },
    )

    const body = parseFetchBody(mock)
    expect(body.type).toBe("interactive")
    expect(body.interactive).toEqual({
      type: "cta_url",
      body: { text: "Visit our website" },
      footer: { text: "Powered by us" },
      action: {
        name: "cta_url",
        parameters: {
          display_text: "Open Site",
          url: "https://example.com",
        },
      },
    })
  })

  // ── sendProduct ──

  it("should send product message with body text", async () => {
    const mock = mockFetch(SUCCESS)
    const client = createClient()

    await client.sendProduct("5511999999999", "catalog-001", "product-abc", "Check this out!")

    const body = parseFetchBody(mock)
    expect(body.type).toBe("interactive")
    expect(body.interactive).toEqual({
      type: "product",
      body: { text: "Check this out!" },
      action: {
        catalog_id: "catalog-001",
        product_retailer_id: "product-abc",
      },
    })
  })

  it("should send product message without body text", async () => {
    const mock = mockFetch(SUCCESS)
    const client = createClient()

    await client.sendProduct("5511999999999", "catalog-001", "product-abc")

    const body = parseFetchBody(mock)
    expect(body.interactive.body).toBeUndefined()
    expect(body.interactive.action).toEqual({
      catalog_id: "catalog-001",
      product_retailer_id: "product-abc",
    })
  })

  // ── Custom API Version ──

  it("should use custom API version in URL", async () => {
    const mock = mockFetch(SUCCESS)
    const client = new WhatsApp({
      phoneNumberId: PHONE_ID,
      accessToken: TOKEN,
      apiVersion: "v21.0",
    })

    await client.sendText("5511999999999", "Hello")

    expect(parseFetchUrl(mock)).toBe(`https://graph.facebook.com/v21.0/${PHONE_ID}/messages`)
  })
})
