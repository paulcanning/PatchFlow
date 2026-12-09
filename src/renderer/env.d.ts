import type { AvApi } from '../preload'
declare global {
  interface Window {
    av: AvApi
  }
}
declare module '*?raw' {
  const text: string
  export default text
}
