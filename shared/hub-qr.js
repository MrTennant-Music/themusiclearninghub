// Generate share images on demand without sending profile settings or room PINs off site.
let loading;
function loadEncoder() {
  if (window.qrcode) return Promise.resolve(window.qrcode);
  if (!loading) loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL('../vendor/qrcode-generator/qrcode.js', import.meta.url).href;
    script.onload = () => resolve(window.qrcode);
    script.onerror = () => {
      loading = undefined;
      script.remove();
      reject(new Error('QR encoder could not be loaded'));
    };
    document.head.appendChild(script);
  });
  return loading;
}

export async function qrSource(url) {
  const make = await loadEncoder();
  const qr = make(0, 'L');
  qr.addData(url);
  qr.make();
  return 'data:image/svg+xml,' + encodeURIComponent(qr.createSvgTag({ scalable: true }));
}

export async function showQr(image, url) {
  image.dataset.link = url;
  image.removeAttribute('src');
  try {
    const src = await qrSource(url);
    if (image.dataset.link === url) image.src = src;
  } catch {
    if (image.dataset.link === url) image.alt = 'QR code unavailable. Use Copy Link to share.';
  }
}
