// stylesheets imported for their side effect (Vite injects them)
declare module '*.css'
// Vite: import a file's URL (MediaPipe's runtime and model, nodes/tracking.worker.ts)
declare module '*?url' {
  const url: string
  export default url
}
// Vite: import a file's text (the README, for the help: help.ts)
declare module '*?raw' {
  const text: string
  export default text
}
