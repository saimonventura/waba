# @saimonventura/waba

[![npm](https://img.shields.io/npm/v/@saimonventura/waba)](https://www.npmjs.com/package/@saimonventura/waba) [![downloads](https://img.shields.io/npm/dm/@saimonventura/waba)](https://www.npmjs.com/package/@saimonventura/waba) [![license](https://img.shields.io/npm/l/@saimonventura/waba)](LICENSE) [![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)](https://www.typescriptlang.org/) [![tests](https://img.shields.io/badge/tests-262%20passing-brightgreen)]() [![zero deps](https://img.shields.io/badge/dependencies-0-brightgreen)]() [![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

**The complete WhatsApp Cloud API SDK for TypeScript.** Zero dependencies. 95 methods. Every API surface covered.

```ts
import { WhatsApp } from "@saimonventura/waba"

const wa = new WhatsApp({
  phoneNumberId: "YOUR_PHONE_NUMBER_ID",
  accessToken: "YOUR_ACCESS_TOKEN",
})

await wa.sendText("5511999999999", "Hello from waba!")
```

## Why waba?

| | **waba** | whatsapp-api-js | @kapso/whatsapp-cloud-api |
|---|:---:|:---:|:---:|
| **API methods** | 95 | ~30 | ~25 |
| **Dependencies** | 0 | 1+ | 5+ (Zod, etc.) |
| **Flows API** | 9 methods | - | - |
| **Analytics API** | 3 methods | - | - |
| **QR Codes API** | 4 methods | - | - |
| **Commerce API** | Full | Partial | - |
| **Broadcast** | Built-in (batched) | - | - |
| **Webhook parsing** | Typed + HMAC | Typed | Basic |
| **Bundle size** | ~15KB | ~50KB | ~80KB |
| **TypeScript** | Strict, 49 interfaces | Yes | Yes |
| **Runtime** | Node 18+, Bun, Deno | Node | Node |

**waba** uses only native `fetch` and `FormData` — no polyfills, no bloat, works everywhere.

## Install

```bash
npm install @saimonventura/waba
# or
pnpm add @saimonventura/waba
# or
bun add @saimonventura/waba
```

## Quick Start

```ts
import { WhatsApp } from "@saimonventura/waba"

const wa = new WhatsApp({
  phoneNumberId: "YOUR_PHONE_NUMBER_ID",
  accessToken: "YOUR_ACCESS_TOKEN",
  wabaId: "YOUR_WABA_ID",   // needed for templates, analytics, flows
  apiVersion: "v25.0",      // optional, defaults to v25.0
  validate: true,           // optional, defaults to false — see "Input validation" below
})
```

### Input validation

The `validate` flag (default `false`) enables client-side checks against Meta's published character limits before sending. With `validate: true`, the SDK throws a `ValidationError` (with `field` and `limit` properties) for over-limit text/header/footer/button content and template char-limit overflows. Without it, the SDK is a thin pass-through and Meta will reject the call server-side instead.

Structural checks (e.g. carousel must have 2–10 cards, all cards must share the same component structure, body is required) **always** run regardless of the flag — they prevent malformed JSON from being sent at all.

## Messaging

### Text

```ts
await wa.sendText(to, "Hello!")
await wa.sendText(to, "Check this: https://example.com", { previewUrl: true })
await wa.sendText(to, "Replying", { replyTo: "wamid.xxx" })
```

### Media

```ts
await wa.sendImage(to, { url: "https://example.com/photo.jpg" }, "Caption")
await wa.sendVideo(to, { url: "https://example.com/video.mp4" }, "My video")
await wa.sendDocument(to, { url: "https://example.com/file.pdf" }, "invoice.pdf", "Your invoice")
await wa.sendAudio(to, { id: "media_id_from_upload" })
await wa.sendSticker(to, { url: "https://example.com/sticker.webp" })
```

Pass exactly one media source to each method. Use `{ id }` for uploaded media or `{ url }` for a public HTTP(S) URL. Images, videos and documents support an optional `caption` of up to 1,024 characters. Documents also support an optional `filename` with a file extension. Audio and stickers have neither field. [Image messages](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/image-messages/) · [Video messages](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/video-messages/) · [Document messages](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/document-messages/) · [Sticker messages](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/sticker-messages/)

#### Voice notes

```ts
const { id } = await wa.uploadMedia(oggOpusMonoBytes, "audio/ogg; codecs=opus")
await wa.sendAudio(to, { id }, { voice: true })
await wa.sendAudio(to, { url: "https://example.com/voice.ogg" }, { voice: true })
```

`sendAudio` sends `type: "audio"` with `audio.voice: true` alongside `audio.id` or `audio.link` in the Graph `/messages` payload. Omitting `voice` or setting it to `false` sends basic audio and leaves the field out of the payload. Meta requires an `.ogg` file encoded as mono Opus and lists a 16 MB maximum. WhatsApp displays a download icon above 512 KB. The audio guide specifies the size limit and lists no separate duration limit. [Meta audio messages](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/audio-messages/) · [Meta audio by URL](https://www.postman.com/meta/whatsapp-business-platform/request/juzqcg2/send-audio-message-by-url)

### Location & Contacts

```ts
await wa.sendLocation(to, { lat: -23.55, lng: -46.63, name: "Office", address: "Sao Paulo" })

await wa.sendContacts(to, [{
  name: { formatted_name: "Jane Doe" },
  phones: [{ phone: "+5511999999999" }],
}])
```

### Reactions

```ts
await wa.sendReaction(to, "wamid.xxx", "\u{1f44d}")
await wa.removeReaction(to, "wamid.xxx")
```

## Interactive Messages

### Buttons (up to 3)

```ts
await wa.sendButtons(to, "Choose an option:", [
  { id: "yes", title: "Yes" },
  { id: "no", title: "No" },
], { header: "Confirm", footer: "Tap a button" })
```

### List Menu

```ts
await wa.sendList(to, "Our menu:", "View options", [
  {
    title: "Burgers",
    rows: [
      { id: "classic", title: "Classic Burger", description: "$9.90" },
      { id: "cheese", title: "Cheeseburger", description: "$11.90" },
    ],
  },
])
```

### CTA URL

```ts
await wa.sendCTA(to, "Visit our website", { text: "Open", url: "https://example.com" })
```

### Product & Catalog

```ts
await wa.sendProduct(to, "CATALOG_ID", "PRODUCT_ID", "Check this out")
await wa.sendProductList(to, "Our Products", "Browse our catalog", "CATALOG_ID", sections)
await wa.sendCatalog(to, "See everything we have!", { thumbnailProductId: "PRODUCT_ID" })
```

### Location Request

```ts
await wa.sendLocationRequest(to, "Please share your delivery address")
```

### Flows

```ts
await wa.sendFlow(to, "Complete your order", {
  flowId: "FLOW_ID",
  flowCta: "Start",
  mode: "published",
})
```

## Payments (Brazil & India)

Send payment requests via PIX (Brazil) or UPI (India):

### Order Details

```ts
await wa.sendOrderDetails(to, "Your order summary", {
  referenceId: "order_123",
  paymentType: "br",                    // "br" for PIX, "upi" for India
  paymentConfiguration: "CONFIG_ID",     // from Meta Business Manager
  currency: "BRL",
  totalAmount: { value: 2990, offset: 100 },  // R$ 29.90
  order: {
    status: "pending",
    items: [{
      retailer_id: "burger_01",
      name: "Classic Burger",
      amount: { value: 1990, offset: 100 },
      quantity: 1,
    }],
    subtotal: { value: 1990, offset: 100 },
    tax: { value: 500, offset: 100 },
    shipping: { value: 500, offset: 100 },
  },
}, { header: "Your Order", footer: "Pay with PIX" })
```

### Order Status

```ts
await wa.sendOrderStatus(to, "Payment confirmed!", {
  referenceId: "order_123",
  order: { status: "completed", description: "PIX received" },
})
```

### Catalog Order Webhooks

```ts
import {
  parseWebhook,
  parseCatalogOrderEvent,
  productRetailerId,
  toWhatsAppOrderStatus,
} from "@saimonventura/waba"

const events = parseWebhook(req.body)
for (const event of events) {
  const order = parseCatalogOrderEvent(event)
  if (!order) continue

  // order.catalogId, order.productItems, order.from, order.messageId
}

const retailerId = productRetailerId(529) // "product:529"
const wabaStatus = toWhatsAppOrderStatus("out_for_delivery") // "shipped"
```

## Templates

```ts
// Send
await wa.sendTemplate(to, "hello_world", "en_US")

// With parameters
await wa.sendTemplate(to, "order_update", "pt_BR", [
  { type: "body", parameters: [{ type: "text", text: "Order #123" }] },
])

// CRUD (requires wabaId)
const templates = await wa.listTemplates({ status: "APPROVED" })
await wa.createTemplate({ name: "my_template", language: "pt_BR", category: "UTILITY", components: [] })
await wa.deleteTemplate("my_template")
```

### Creating templates (typed builders)

Avoid hand-crafting `components` arrays. Two helpers cover most marketing/utility cases:

```ts
// Standard template — header + body + footer + buttons
await wa.createStandardTemplate({
  name: "order_shipped",
  language: "pt_BR",
  category: "UTILITY",
  header: { type: "text", text: "Pedido enviado, {{1}}!", example: "Pablo" },
  body: { text: "Seu pedido {{1}} chega em {{2}}.", example: ["#1234", "3 dias"] },
  footer: "Triptem © 2026",
  buttons: [
    { type: "url", text: "Rastrear", url: "https://triptem.com/order/{{1}}", example: "1234" },
    { type: "phone_number", text: "Ligar", phone_number: "+5511999999999" },
  ],
})

// Carousel template — 2 to 10 product cards (uploaded handles via uploadMediaResumable)
await wa.createCarouselTemplate({
  name: "promo_v1",
  language: "pt_BR",
  body: { text: "Confira nossas ofertas! 🛒" },
  cards: [
    {
      header: { format: "image", handle: handle1 },
      body: { text: "Produto A\n*R$ 9,90*" },
      buttons: [{ type: "url", text: "Comprar", url: "https://shop.example.com" }],
    },
    {
      header: { format: "image", handle: handle2 },
      body: { text: "Produto B\n*R$ 19,90*" },
      buttons: [{ type: "url", text: "Comprar", url: "https://shop.example.com" }],
    },
  ],
})
```

Both helpers validate invariants before submitting (carousel: 2–10 cards, all cards must share the same component structure; standard: body required, char limits enforced) and throw a descriptive `Error` on violation.

## Catalog Management

Sync products from your ERP/database into Meta Catalogs linked to a WABA. Covers BM-level catalog CRUD plus product CRUD and bulk batch operations.

> Requires `catalog_management` (and `business_management` for BM-level operations) on your access token.

### Catalogs (BM-level)

```ts
const owned = await wa.listOwnedCatalogs(BM_ID, { fields: ["id", "name", "product_count"] })
const shared = await wa.listClientCatalogs(BM_ID)              // catalogs other BMs shared with you

const { id } = await wa.createCatalog(BM_ID, { name: "My Store", vertical: "commerce" })
const catalog = await wa.getCatalog(id, ["id", "name", "vertical", "product_count"])
await wa.deleteCatalog(id)
```

### Products (catalog-level)

```ts
const { id: productId } = await wa.createProduct(CATALOG_ID, {
  retailer_id: "sku-001",                              // your SKU — unique per catalog
  name: "Abridor Inox",
  description: "Abridor combinado total inox encartelado.",
  image_url: "https://cdn.example.com/abridor.jpg",
  price: 690,                                          // integer, smallest currency unit (e.g. 690 = R$ 6,90)
  currency: "BRL",                                     // ISO 4217
  availability: "in stock",
  condition: "new",
  url: "https://shop.example.com/abridor",             // required by Meta
})

await wa.updateProduct(productId, { price: 590, availability: "out of stock" })

const product = await wa.getProduct(productId, ["id", "retailer_id", "name", "price", "availability"])

const page = await wa.listProducts(CATALOG_ID, {
  limit: 50,
  fields: ["id", "retailer_id", "name", "price"],
  // after: page.paging.cursors.after  ← cursor-based paging
})

await wa.deleteProduct(productId)
```

### Batch (1–5000 ops, async)

For ERP sync, use `batchProducts` to send up to 5000 CREATE/UPDATE/DELETE operations in a single call. The discriminated `ProductBatchRequest` enforces the right shape per method (CREATE requires full data, UPDATE takes a partial, DELETE takes only `retailer_id`).

```ts
const result = await wa.batchProducts(CATALOG_ID, [
  { method: "CREATE", retailer_id: "sku-001", data: { /* full ProductCreateInput */ } },
  { method: "UPDATE", retailer_id: "sku-002", data: { price: 1990 } },
  { method: "DELETE", retailer_id: "sku-003" },
], { allowUpsert: true })                              // optional — UPDATE creates if missing

// `result.handles` is populated only when Meta accepted the payload.
const handles = result.handles ?? []
if (handles.length > 0) {
  const status = await wa.getBatchStatus(CATALOG_ID, handles[0])
  // → { handle, status: "queued" | "started" | "in_progress" | "finished" | "errored", ... }
}
```

**Error handling** — when Meta rejects the payload (validation pre-queue), the SDK throws a `WhatsAppError` with `title: "batch_validation_failed"` and `details` containing the per-item errors. When `getBatchStatus` is called with an unknown/expired handle (Meta returns empty `data`), it throws with `title: "empty_batch_status"` so callers can distinguish that from a batch that genuinely errored.

## Broadcast

Send templates to thousands of recipients with automatic batching and rate limiting:

```ts
const result = await wa.broadcastTemplate(
  ["5511999999999", "5511888888888", /* ...thousands more */],
  "promo_campaign",
  "pt_BR",
  [{ type: "body", parameters: [{ type: "text", text: "20% OFF" }] }],
  { batchSize: 50, delayMs: 100 },
)

console.log(`Sent: ${result.succeeded.length}, Failed: ${result.failed.length}`)
```

## Media Management

```ts
const { id } = await wa.uploadMedia(fileBytes, "image/jpeg")
const { url } = await wa.getMediaUrl(id)
const bytes = await wa.downloadMedia(url)
await wa.deleteMedia(id)
```

`uploadMedia` accepts `Uint8Array` or `Blob` and uses the supplied MIME type for the multipart file. When the supplied MIME type is missing, blank, or cannot be set on a `Blob`, the Blob keeps its original type. For uploads and sends, Meta documents the following formats and size limits. [Supported media types](https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/media#supported-media-types)

| Message type | MIME types | Maximum size |
| --- | --- | --- |
| Audio | `audio/aac`, `audio/amr`, `audio/mpeg`, `audio/mp4`, `audio/ogg` with mono Opus | 16 MB |
| Image | `image/jpeg`, `image/png`, `image/webp` (static) | 5 MB |
| Video | `video/mp4`, `video/3gpp` (H.264 video with zero or one AAC audio stream) | 16 MB |
| Document | `text/plain`, `application/pdf`, `application/msword`, `application/vnd.ms-excel`, `application/vnd.ms-powerpoint`, and the Open XML MIME types for `.docx`, `.xlsx`, `.pptx` | 100 MB |
| Sticker | `image/webp` | 100 KB static, 500 KB animated |

With `validate: true`, the SDK requires a single media source, checks caption length, and requires an upload MIME type. Graph validates the actual file, including its format, codec and size.

## Webhooks

### With Express

```ts
import express from "express"
import { WhatsApp } from "@saimonventura/waba"

const app = express()

// Verification (GET)
app.get("/webhook", (req, res) => {
  try {
    const challenge = WhatsApp.verifyWebhook(req.query, "YOUR_VERIFY_TOKEN")
    res.send(challenge)
  } catch {
    res.sendStatus(403)
  }
})

// Receive events (POST)
app.post("/webhook", express.json(), (req, res) => {
  const events = WhatsApp.parseWebhook(req.body)

  for (const event of events) {
    if (event.type === "message") {
      console.log(`${event.contact.profile.name}: ${event.message.type}`)
    }
    if (event.type === "status") {
      console.log(`Message ${event.status.id}: ${event.status.status}`)
    }
  }

  res.sendStatus(200)
})
```

### With Hono

```ts
import { Hono } from "hono"
import { WhatsApp } from "@saimonventura/waba"

const app = new Hono()

app.get("/webhook", (c) => {
  try {
    const challenge = WhatsApp.verifyWebhook(c.req.query(), "YOUR_VERIFY_TOKEN")
    return c.text(challenge)
  } catch {
    return c.text("Forbidden", 403)
  }
})

app.post("/webhook", async (c) => {
  const events = WhatsApp.parseWebhook(await c.req.json())

  for (const event of events) {
    if (event.type === "message") {
      console.log(`${event.contact.profile.name}: ${event.message.type}`)
    }
  }

  return c.text("OK")
})
```

### HMAC Signature Verification

Always verify signatures in production:

```ts
// Verify + parse in one step
const events = WhatsApp.parseWebhookWithSignature(rawBody, req.headers["x-hub-signature-256"], APP_SECRET)

// Or verify separately
const isValid = WhatsApp.validateSignature(rawBody, signature, APP_SECRET)
```

## Flows Management

Full CRUD for WhatsApp Flows:

```ts
const { id } = await wa.createFlow("Order Flow", ["OTHER"])
await wa.updateFlowJSON(id, JSON.stringify(flowDefinition))
await wa.publishFlow(id)

const flows = await wa.listFlows()
const flow = await wa.getFlow(id)
const assets = await wa.getFlowAssets(id)

await wa.deprecateFlow(id)
await wa.deleteFlow(id)
```

## QR Codes

```ts
const qr = await wa.createQR("Hello! How can I help?", "png")
console.log(qr.qr_image_url)  // direct link to QR image
console.log(qr.deep_link_url) // wa.me deep link

const { data: codes } = await wa.listQRCodes()
await wa.updateQR(codes[0].code, "Updated message")
await wa.deleteQR(codes[0].code)
```

## Analytics

```ts
const now = Math.floor(Date.now() / 1000)
const thirtyDaysAgo = now - 86400 * 30

const analytics = await wa.getAnalytics(thirtyDaysAgo, now, "DAY")
const conversations = await wa.getConversationAnalytics(thirtyDaysAgo, now, "DAILY")
const templateStats = await wa.getTemplateAnalytics(thirtyDaysAgo, now, ["TEMPLATE_ID"])
```

## Business Profile & Phone

```ts
const profile = await wa.getBusinessProfile()
await wa.updateBusinessProfile({ about: "We deliver great products" })

const info = await wa.getPhoneInfo()
const { data: numbers } = await wa.listPhoneNumbers()
const health = await wa.getHealthStatus()
```

## Error Handling

All API errors throw `WhatsAppError` with Meta's error codes:

```ts
import { WhatsAppError } from "@saimonventura/waba"

try {
  await wa.sendText(to, "Hello")
} catch (err) {
  if (err instanceof WhatsAppError) {
    console.log(err.code)       // Meta error code (e.g. 131030)
    console.log(err.httpStatus) // HTTP status (e.g. 400, 429)
    console.log(err.message)    // Human-readable message
    console.log(err.details)    // fbtrace_id for Meta support
  }
}
```

## TypeScript

Types and commerce helpers are exported:

```ts
import type {
  WhatsAppConfig, SendAudioOptions, SendMessageOptions, SendMessageResult,
  MediaSource, Button, ListSection, CTAAction,
  LocationData, ContactData, FlowAction,
  TemplateComponent, TemplateCreateRequest,
  MediaUploadResult, MediaUrlResult,
  BusinessProfile, PhoneInfo, CommerceSettings,
  HealthStatusResponse, PhoneNumberEntry, QRCode, FlowInfo,
  WebhookEvent, InboundMessage, StatusUpdate, BroadcastResult,
  CatalogOrderWebhook, WhatsAppOrderStatusValue,
} from "@saimonventura/waba"
```

## All 95 Methods

| Category | Methods |
|---|---|
| **Messaging** | `sendText` `sendImage` `sendAudio` `sendVideo` `sendDocument` `sendSticker` `sendLocation` `sendContacts` |
| **Reactions** | `sendReaction` `removeReaction` |
| **Interactive** | `sendButtons` `sendList` `sendCTA` `sendProduct` `sendProductList` `sendCatalog` `sendLocationRequest` `sendAddressMessage` `sendFlow` `sendVoiceCall` `sendOrderDetails` `sendOrderStatus` |
| **Status** | `markAsRead` `sendTypingIndicator` |
| **Templates** | `sendTemplate` `sendCarouselTemplate` `sendAuthTemplate` `sendCouponTemplate` `listTemplates` `getTemplate` `createTemplate` `createStandardTemplate` `createCarouselTemplate` `updateTemplate` `deleteTemplate` |
| **Media** | `uploadMedia` `uploadMediaResumable` `getMediaUrl` `downloadMedia` `deleteMedia` |
| **Business Profile** | `getBusinessProfile` `updateBusinessProfile` |
| **Phone** | `getPhoneInfo` `registerPhone` `deregisterPhone` `requestVerificationCode` `verifyCode` |
| **Two-Step** | `setTwoStepPin` `removeTwoStepPin` |
| **Block** | `blockUser` `unblockUser` |
| **Commerce** | `getCommerceSettings` `updateCommerceSettings` |
| **Catalog** | `listOwnedCatalogs` `listClientCatalogs` `createCatalog` `getCatalog` `deleteCatalog` |
| **Products** | `createProduct` `getProduct` `updateProduct` `deleteProduct` `listProducts` `batchProducts` `getBatchStatus` |
| **Commerce Helpers** | `parseCatalogOrderEvent` `parseCatalogOrderMessage` `isCatalogOrderEvent` `isOrderMessage` `productRetailerId` `variantRetailerId` `parseRetailerId` `toWhatsAppOrderStatus` `canSendOrderStatus` |
| **Health** | `getHealthStatus` |
| **Phone Numbers** | `listPhoneNumbers` |
| **QR Codes** | `createQR` `listQRCodes` `updateQR` `deleteQR` |
| **Flows** | `createFlow` `listFlows` `getFlow` `updateFlow` `publishFlow` `deprecateFlow` `deleteFlow` `getFlowAssets` `updateFlowJSON` |
| **Analytics** | `getAnalytics` `getConversationAnalytics` `getTemplateAnalytics` `getTemplatePerformance` `getPricingAnalytics` `getCallAnalytics` |
| **Calling** | `initiateCall` `acceptCall` `rejectCall` `terminateCall` |
| **Broadcast** | `broadcastTemplate` |
| **Webhooks** | `verifyWebhook` `parseWebhook` `validateSignature` `parseWebhookWithSignature` |

## Contributing

Contributions are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## License

MIT
