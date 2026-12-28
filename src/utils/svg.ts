/**
 * Sanitizes raw SVG markup before rendering or storing so pasted vector icons
 * never execute scripts or unsafe event handlers.
 */
export function sanitizeSvg(rawSvg: string): string | null {
  const trimmed = rawSvg.trim();
  if (!trimmed.toLowerCase().includes('<svg')) {
    return null;
  }

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(trimmed, 'image/svg+xml');
    const parseError = doc.querySelector('parsererror');
    if (parseError) {
      return null;
    }

    const svgEl = doc.documentElement;
    if (!svgEl || svgEl.tagName.toLowerCase() !== 'svg') {
      return null;
    }

    const blockedTags = new Set(['script', 'foreignobject', 'iframe', 'object', 'embed', 'link']);
    const elements = Array.from(svgEl.querySelectorAll('*'));
    for (const el of elements) {
      if (blockedTags.has(el.tagName.toLowerCase())) {
        el.remove();
        continue;
      }
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        const value = attr.value.trim().toLowerCase();
        if (name.startsWith('on') || value.startsWith('javascript:') || value.startsWith('data:text/html')) {
          el.removeAttribute(attr.name);
        }
      }
    }

    for (const attr of Array.from(svgEl.attributes)) {
      if (attr.name.toLowerCase().startsWith('on')) {
        svgEl.removeAttribute(attr.name);
      }
    }

    if (!svgEl.getAttribute('viewBox') && svgEl.getAttribute('width') && svgEl.getAttribute('height')) {
      const w = parseFloat(svgEl.getAttribute('width') || '24');
      const h = parseFloat(svgEl.getAttribute('height') || '24');
      if (!Number.isNaN(w) && !Number.isNaN(h) && w > 0 && h > 0) {
        svgEl.setAttribute('viewBox', `0 0 ${w} ${h}`);
      }
    }

    svgEl.removeAttribute('width');
    svgEl.removeAttribute('height');
    svgEl.setAttribute('class', 'w-full h-full');

    return new XMLSerializer().serializeToString(svgEl);
  } catch {
    return null;
  }
}

export function extractSvgDimensions(rawSvg: string): string {
  const viewBoxMatch = rawSvg.match(/viewBox=["']\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
  if (viewBoxMatch) {
    return `${Math.round(Number(viewBoxMatch[1]))} × ${Math.round(Number(viewBoxMatch[2]))}`;
  }
  const wMatch = rawSvg.match(/\bwidth=["']([\d.]+)/i);
  const hMatch = rawSvg.match(/\bheight=["']([\d.]+)/i);
  if (wMatch && hMatch) {
    return `${Math.round(Number(wMatch[1]))} × ${Math.round(Number(hMatch[1]))}`;
  }
  return '矢量缩放';
}

export function svgToDataUrl(svgCode: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgCode)}`;
}
