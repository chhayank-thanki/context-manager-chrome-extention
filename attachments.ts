export type AttachmentMeta = {
  name: string;
  url: string;
  alt?: string;
};

const CONTAINER_BLACKLIST = [
  "nav",
  "aside",
  "header",
  "footer",
  "button",
  "a",
  "form",
  '[role="navigation"]',
  '[role="menu"]',
  '[data-testid*="sidebar"]',
  '[data-testid*="nav"]',
  '[data-testid*="account"]',
  '[data-testid*="profile"]',
  '[data-testid*="composer"]',
  '[contenteditable="true"]',
];

const isInsidePageChrome = (element: Element) => Boolean(element.closest(CONTAINER_BLACKLIST.join(",")));

export const detectAttachmentsFromPage = (): AttachmentMeta[] => {
  const images = Array.from(document.querySelectorAll("img"));
  const seen = new Set<string>();
  const attachments: AttachmentMeta[] = [];

  for (const img of images) {
    if (!img.src) continue;
    if (isInsidePageChrome(img)) continue;

    try {
      const url = new URL(img.src, window.location.href).toString();
      if (seen.has(url)) continue;
      seen.add(url);

      const alt = (img.getAttribute("alt") || "").trim();
      const name = alt || url.split("/").pop() || `attachment-${seen.size}`;

      attachments.push({ name, url, alt: alt || undefined });
    } catch (e) {
      // ignore invalid URLs
    }
  }

  return attachments;
};
