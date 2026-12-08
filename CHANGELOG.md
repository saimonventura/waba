# Changelog

## 1.4.0

### Added

- Send voice notes by media ID or URL with `sendAudio(to, media, { voice: true })`.
- With `validate: true`, require a single media source (`id` or `url`), check caption lengths, and require an upload MIME type.

### Fixed

- Use the supplied MIME type for the multipart file when uploading a `Blob`, preserving its bytes. Keep the original Blob type when the supplied type is missing, blank, or cannot be set on a Blob.
