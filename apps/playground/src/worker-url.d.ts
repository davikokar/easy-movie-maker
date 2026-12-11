// Vite's `?worker&url`: the URL of the bundled script, without Vite's client types.
declare module '*?worker&url' {
  const url: string;
  export default url;
}
