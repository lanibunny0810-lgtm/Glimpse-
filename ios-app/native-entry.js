// Bundled into www/native.js by build.mjs. Only the iPhone app loads it (the website never does).
// It hands the native plugins to the app code (app-source/src/adapter.js and index.html look for
// window.GlimpseNative). Opened in an ordinary browser it does nothing, so the copy behaves like the website.
import {Capacitor} from '@capacitor/core';
import {FirebaseAuthentication} from '@capacitor-firebase/authentication';
import {FirebaseMessaging} from '@capacitor-firebase/messaging';

if (Capacitor.isNativePlatform()) {
  window.GlimpseNative = {
    platform: Capacitor.getPlatform(),
    auth: FirebaseAuthentication,
    messaging: FirebaseMessaging,
    // "Share invite link" sends people to the website, not to the app's internal address.
    webURL: 'https://lanibunny0810-lgtm.github.io/Glimpse-/'
  };
}
