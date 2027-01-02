/**
 * Canvas text only uses a font once it is decoded. Without this wait the first
 * frames render in the fallback face and the ayah looks wrong.
 */
const FACES = [
    'bold 80px Amiri',
    '400 20px Amiri',
    '600 20px Cairo',
    'bold 21px Cairo',
    'bold 24px Cairo',
    'bold 30px Cairo',
    '600 18px Cairo',
    'bold 80px "Reem Kufi"',
    'bold 80px "Noto Naskh Arabic"',
];

export async function ensureFonts(): Promise<void> {
    if (typeof document === 'undefined' || !('fonts' in document)) return;
    await Promise.all(FACES.map((face) => document.fonts.load(face).catch(() => [])));
    await document.fonts.ready;
}
