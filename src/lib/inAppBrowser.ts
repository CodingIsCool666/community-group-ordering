export type InAppBrowserDetection = {
  isInApp: boolean;
  isLine: boolean;
  isInstagram: boolean;
  isFacebook: boolean;
  isTikTok: boolean;
};

export const detectInAppBrowser = (userAgent: string): InAppBrowserDetection => {
  const ua = userAgent ?? '';
  const isLine = /Line\//i.test(ua);
  const isInstagram = /Instagram/i.test(ua);
  const isFacebook = /FBAN|FBAV/i.test(ua);
  const isTikTok = /TikTok/i.test(ua);
  return {
    isInApp: isLine || isInstagram || isFacebook || isTikTok,
    isLine,
    isInstagram,
    isFacebook,
    isTikTok,
  };
};
