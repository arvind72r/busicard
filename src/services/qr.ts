// Generate a QR code as a data URI (GIF) using the pure-JS qrcode-generator.
// No native module needed — the result renders in a normal <Image source={{uri}}>.
import qrcode from 'qrcode-generator';

// Build a scannable QR data URI for the given text (e.g. a vCard string).
export function qrDataUri(text: string, cellSize = 6, margin = 4): string {
  // Type 0 = auto-pick the smallest version that fits; 'M' error correction.
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return qr.createDataURL(cellSize, margin);
}
