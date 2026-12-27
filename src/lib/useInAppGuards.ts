'use client';

import { useEffect } from 'react';
import { detectInAppBrowser } from './inAppBrowser';

export const useInAppGuards = () => {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const ua = navigator.userAgent || '';
    const {
      isInApp,
      isLine,
      isInstagram,
      isFacebook,
      isTikTok,
      isWeChat,
      isWhatsApp,
    } = detectInAppBrowser(ua);

    if (isInApp) {
      root.classList.add('inapp');
    }
    if (isLine) {
      root.classList.add('line-inapp');
    }
    if (isInstagram) {
      root.classList.add('instagram-inapp');
    }
    if (isFacebook) {
      root.classList.add('facebook-inapp');
    }
    if (isTikTok) {
      root.classList.add('tiktok-inapp');
    }
    if (isWeChat) {
      root.classList.add('wechat-inapp');
    }
    if (isWhatsApp) {
      root.classList.add('whatsapp-inapp');
    }
    root.classList.add('no-transform-parent');

    return () => {
      if (isInApp) {
        root.classList.remove('inapp');
      }
      if (isLine) {
        root.classList.remove('line-inapp');
      }
      if (isInstagram) {
        root.classList.remove('instagram-inapp');
      }
      if (isFacebook) {
        root.classList.remove('facebook-inapp');
      }
      if (isTikTok) {
        root.classList.remove('tiktok-inapp');
      }
      if (isWeChat) {
        root.classList.remove('wechat-inapp');
      }
      if (isWhatsApp) {
        root.classList.remove('whatsapp-inapp');
      }
      root.classList.remove('no-transform-parent');
    };
  }, []);
};
