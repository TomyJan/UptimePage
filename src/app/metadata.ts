export function setPageMetadata({
  title,
  description,
  siteUrl,
  canonicalPath,
  indexable,
}: {
  title: string;
  description: string;
  siteUrl: string;
  canonicalPath: string | null;
  indexable: boolean;
}) {
  document.title = title;
  const meta = (selector: string, attribute: 'name' | 'property', identity: string) => {
    let element = document.head.querySelector<HTMLMetaElement>(selector);
    if (!element) {
      element = document.createElement('meta');
      element.setAttribute(attribute, identity);
      document.head.append(element);
    }
    return element;
  };
  meta('meta[name="description"]', 'name', 'description').content = description;
  meta('meta[property="og:title"]', 'property', 'og:title').content = title;
  meta('meta[property="og:description"]', 'property', 'og:description').content = description;
  meta('meta[name="robots"]', 'name', 'robots').content = indexable
    ? 'index,follow'
    : 'noindex,nofollow';
  const canonicalUrl = canonicalPath ? `${siteUrl}${canonicalPath}` : null;
  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (canonicalUrl) {
    canonical ??= document.createElement('link');
    canonical.rel = 'canonical';
    canonical.href = canonicalUrl;
    document.head.append(canonical);
  } else canonical?.remove();
  if (canonicalUrl) meta('meta[property="og:url"]', 'property', 'og:url').content = canonicalUrl;
  else document.head.querySelector('meta[property="og:url"]')?.remove();
}
