/** @returns {import('vite').HtmlTagDescriptor} */
const meta = (name, content, by = 'property') => ({ tag: 'meta', attrs: { [by]: name, content }, injectTo: 'head' });

/**
 * Vite plugin: the picture shown with a shared link needs a full address, which only the deployment knows (`SITE_URL`).
 * @returns {import('vite').Plugin}
 */
export function sharePicture() {
  const site = process.env.SITE_URL?.replace(/\/*$/, '/');
  return {
    name: 'share-picture',
    transformIndexHtml: () => (site === undefined ? [] : [meta('og:url', site), meta('og:image', `${site}icons/share.png`), meta('twitter:card', 'summary_large_image', 'name')]),
  };
}
