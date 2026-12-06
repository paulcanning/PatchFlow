import type { AvApi } from '../preload'
declare global {
  interface Window {
    av: AvApi
  }
}
