/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "f520a863164c726df28526e911cf0b26"
  }, {
    "url": "pwa-512x512.png",
    "revision": "f56db3e9780379105ba649fce4f6ecc4"
  }, {
    "url": "pwa-192x192.png",
    "revision": "696c0f0fc8023b75e8ab35fba52d09ea"
  }, {
    "url": "index.html",
    "revision": "ad540e257dea4e2d43a3afda85ebc839"
  }, {
    "url": "icon.svg",
    "revision": "146c3b88b4329c41ea0e06986b377d3a"
  }, {
    "url": "favicon.ico",
    "revision": "696c0f0fc8023b75e8ab35fba52d09ea"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "74c654a4cab47ba3ebbb01430cd1da8b"
  }, {
    "url": "assets/workbox-window.prod.es5-BBnX5xw4.js",
    "revision": null
  }, {
    "url": "assets/index-DGRlSOxg.css",
    "revision": null
  }, {
    "url": "assets/index-CzF7smsx.js",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "74c654a4cab47ba3ebbb01430cd1da8b"
  }, {
    "url": "favicon.ico",
    "revision": "696c0f0fc8023b75e8ab35fba52d09ea"
  }, {
    "url": "icon.svg",
    "revision": "146c3b88b4329c41ea0e06986b377d3a"
  }, {
    "url": "pwa-192x192.png",
    "revision": "696c0f0fc8023b75e8ab35fba52d09ea"
  }, {
    "url": "pwa-512x512.png",
    "revision": "f56db3e9780379105ba649fce4f6ecc4"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "f520a863164c726df28526e911cf0b26"
  }, {
    "url": "manifest.webmanifest",
    "revision": "63e74fd0b1c254a28189da03300378af"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
