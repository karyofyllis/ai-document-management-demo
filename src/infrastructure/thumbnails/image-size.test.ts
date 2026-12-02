import { describe, expect, it } from "vitest"
import { readImageSize } from "@/infrastructure/thumbnails/image-size"

const pngHeader = (width: number, height: number) => {
  const bytes = new Uint8Array(24)
  const view = new DataView(bytes.buffer)

  view.setUint32(0, 0x89504e47)
  view.setUint32(16, width)
  view.setUint32(20, height)

  return bytes
}

const jpegHeader = (width: number, height: number) =>
  new Uint8Array([
    0xff,
    0xd8,
    // APP0 with a 4-byte length field and 2 bytes of payload
    0xff,
    0xe0,
    0x00,
    0x04,
    0x00,
    0x00,
    // SOF0: length, precision, height, width
    0xff,
    0xc0,
    0x00,
    0x11,
    0x08,
    height >> 8,
    height & 0xff,
    width >> 8,
    width & 0xff,
    0x00,
    0x00,
  ])

describe("readImageSize", () => {
  it("reads a PNG header", () => {
    expect(readImageSize(pngHeader(30_000, 20_000))).toEqual({
      width: 30_000,
      height: 20_000,
    })
  })

  it("reads a JPEG frame header after other segments", () => {
    expect(readImageSize(jpegHeader(640, 480))).toEqual({
      width: 640,
      height: 480,
    })
  })

  it("returns null for unknown or truncated data", () => {
    expect(readImageSize(new Uint8Array([1, 2, 3]))).toBeNull()
    expect(readImageSize(new Uint8Array([0xff, 0xd8, 0xff]))).toBeNull()
  })
})
