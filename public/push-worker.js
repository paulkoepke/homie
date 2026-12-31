// Part of the service worker. Shows what api/send-push.ts sends.
self.addEventListener('push', (event) => {
  const { title, body, tag, renotify, url } = event.data.json()
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      renotify: Boolean(tag && renotify),
      icon: '/icon-192.png',
      data: { url },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const { url } = event.notification.data
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(([client]) => {
      if (!client) return self.clients.openWindow(url)
      // The open app changes the page itself, without a reload.
      client.postMessage({ type: 'open', url })
      return client.focus()
    }),
  )
})
