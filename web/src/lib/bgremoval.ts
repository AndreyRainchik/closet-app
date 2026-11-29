// On-device background removal (@imgly/background-removal, AGPL — fine for personal use).
// Loaded lazily: the library and its ~40 MB model are only fetched the first time it runs,
// then cached by the service worker.

export type BgProgress = { phase: 'downloading' | 'processing'; fraction: number }

export async function removeBackground(image: Blob, onProgress?: (p: BgProgress) => void): Promise<Blob> {
  const lib = await import('@imgly/background-removal')
  return lib.removeBackground(image, {
    model: 'isnet_quint8',
    output: { format: 'image/png' },
    progress: (key, current, total) => {
      onProgress?.({
        phase: key.startsWith('fetch') ? 'downloading' : 'processing',
        fraction: total > 0 ? current / total : 0,
      })
    },
  })
}
