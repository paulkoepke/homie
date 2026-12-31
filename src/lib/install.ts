/** Fired by Chrome and Edge, not by Safari and not part of the DOM types. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>
}

let installPrompt: InstallPromptEvent | undefined

// The event comes early, so listen before anything is rendered.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  installPrompt = event as InstallPromptEvent
})

export const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  // Older versions of iOS
  ('standalone' in navigator && navigator.standalone === true)

/** Opens the install dialog of the browser. Returns false if it has none. */
export function openInstallPrompt(): boolean {
  if (!installPrompt) return false
  void installPrompt.prompt()
  // Can only be used once.
  installPrompt = undefined
  return true
}
