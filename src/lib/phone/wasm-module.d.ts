// A `.wasm?module` import gives a compiled WebAssembly.Module (@astrojs/cloudflare's module loader).
declare module '*.wasm?module' {
  const module: WebAssembly.Module;
  export default module;
}
