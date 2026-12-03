/** a file under public/data, addressed with this build's stamp so a new deploy is never read from an old cached copy */
export const dataUrl = (path: string) => `${path}?v=${__BUILD__}`
