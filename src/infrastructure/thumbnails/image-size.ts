export interface IImageSize {
  width: number
  height: number
}

const readUint24LE = (view: DataView, offset: number) =>
  view.getUint8(offset) |
  (view.getUint8(offset + 1) << 8) |
  (view.getUint8(offset + 2) << 16)

const readPng = (view: DataView): IImageSize | null => {
  // Signature, then the IHDR chunk: width and height at 16 and 20
  if (view.byteLength < 24 || view.getUint32(0) !== 0x89504e47) return null

  return { width: view.getUint32(16), height: view.getUint32(20) }
}

const readJpeg = (view: DataView): IImageSize | null => {
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return null

  let offset = 2

  while (offset + 9 < view.byteLength) {
    if (view.getUint8(offset) !== 0xff) return null

    const marker = view.getUint8(offset + 1)
    const length = view.getUint16(offset + 2)
    // SOF0 to SOF15 carry the frame size; C4, C8 and CC are other tables
    const isFrame =
      marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)

    if (isFrame) {
      return {
        height: view.getUint16(offset + 5),
        width: view.getUint16(offset + 7),
      }
    }

    offset += 2 + length
  }

  return null
}

const readWebp = (view: DataView): IImageSize | null => {
  // "RIFF" .... "WEBP" then the first chunk
  if (
    view.byteLength < 30 ||
    view.getUint32(0) !== 0x52494646 ||
    view.getUint32(8) !== 0x57454250
  ) {
    return null
  }

  const chunk = view.getUint32(12)

  // VP8X: 24-bit canvas size minus one
  if (chunk === 0x56503858) {
    return {
      width: readUint24LE(view, 24) + 1,
      height: readUint24LE(view, 27) + 1,
    }
  }
  // VP8L: 14-bit sizes minus one, packed after the 0x2f signature
  if (chunk === 0x5650384c) {
    const bits = view.getUint32(21, true)

    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
  }
  // VP8 (lossy): 14-bit sizes after the frame start code
  if (chunk === 0x56503820) {
    return {
      width: view.getUint16(26, true) & 0x3fff,
      height: view.getUint16(28, true) & 0x3fff,
    }
  }

  return null
}

// Reads the size from the header, without decoding the pixels
export const readImageSize = (bytes: Uint8Array): IImageSize | null => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)

  return readPng(view) ?? readJpeg(view) ?? readWebp(view)
}
