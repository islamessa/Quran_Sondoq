const MAX_SIDE = 1280
const MAX_BYTES = 180_000

/** يصغّر الصورة إلى حجم يناسب حفظها داخل قاعدة البيانات (نحو 180 كيلوبايت) */
export async function compressPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode().catch(() => {
      throw new Error('تعذّرت قراءة الصورة. جرّب صورة بصيغة JPG أو PNG.')
    })
    let scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight))
    let quality = 0.8
    for (;;) {
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      const context = canvas.getContext('2d')
      if (!context) throw new Error('المتصفح لا يدعم معالجة الصور.')
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      const dataUrl = canvas.toDataURL('image/jpeg', quality)
      // كل 4 أحرف في base64 تساوي 3 بايتات
      if ((dataUrl.length * 3) / 4 <= MAX_BYTES || scale < 0.1) return dataUrl
      if (quality > 0.5) quality -= 0.15
      else scale *= 0.75
    }
  } finally {
    URL.revokeObjectURL(url)
  }
}
