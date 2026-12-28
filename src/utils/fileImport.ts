import type { AssetFormat, GalleryItem } from '@/src/types/gallery';
import { ensureItemFingerprints } from './dedup';
import { extractSvgDimensions, sanitizeSvg } from './svg';

function readImageInfo(src: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    const timer = window.setTimeout(() => resolve(null), 5000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function stripExtension(filename: string): string {
  return filename.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim() || '未命名藏品';
}

function detectFormat(file: File): AssetFormat {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.svg') || file.type === 'image/svg+xml') return 'SVG';
  if (lower.endsWith('.png') || file.type === 'image/png') return 'PNG';
  if (lower.endsWith('.webp') || file.type === 'image/webp') return 'WEBP';
  return 'JPG';
}

function detectUrlFormat(url: string): AssetFormat {
  const clean = url.split('?')[0].split('#')[0].toLowerCase();
  if (clean.endsWith('.svg')) return 'SVG';
  if (clean.endsWith('.png')) return 'PNG';
  if (clean.endsWith('.webp')) return 'WEBP';
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'JPG';
  return 'URL';
}

function deriveNameFromUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const segment = parsed.pathname.split('/').filter(Boolean).pop();
    if (segment) {
      const cleaned = stripExtension(decodeURIComponent(segment));
      if (cleaned && cleaned.length <= 40 && cleaned !== '未命名藏品') {
        return cleaned;
      }
    }
    return parsed.hostname.replace(/^www\./, '') || '网络图片';
  } catch {
    return '网络图片';
  }
}

function extractHtmlImageMeta(html: string): { src?: string; alt?: string; svg?: string } {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const svg = doc.querySelector('svg');
    if (svg) {
      return { svg: svg.outerHTML };
    }
    const img = doc.querySelector('img');
    if (img) {
      return {
        src: img.getAttribute('src') || undefined,
        alt: img.getAttribute('alt')?.trim() || undefined,
      };
    }
  } catch {
    // Ignore malformed clipboard HTML
  }
  return {};
}

function formatClipboardName(prefix: string): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${prefix} ${hh}:${mm}:${ss}`;
}

export async function parseFileToGalleryItem(
  file: File,
  collectionOverride?: string,
  nameOverride?: string
): Promise<GalleryItem | null> {
  const format = detectFormat(file);
  const rawName = stripExtension(file.name);
  const isGenericClipboardName = !file.name || rawName === 'image' || rawName === 'blob';
  const baseName =
    nameOverride?.trim() || (isGenericClipboardName ? formatClipboardName('剪贴板图片') : rawName);

  if (format === 'SVG') {
    const text = await file.text();
    const sanitized = sanitizeSvg(text);
    if (!sanitized) return null;
    const initialCol = collectionOverride || '导入图标';
    return ensureItemFingerprints({
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: nameOverride?.trim() || (isGenericClipboardName ? formatClipboardName('剪贴板图标') : rawName),
      kind: 'icon',
      format: 'SVG',
      svgCode: sanitized,
      dimensions: extractSvgDimensions(text),
      collection: initialCol,
      collections: [initialCol],
      starred: false,
      createdAt: Date.now(),
    });
  }

  if (!file.type.startsWith('image/')) {
    return null;
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

  const info = await readImageInfo(dataUrl);
  const dimensions = info ? `${info.width} × ${info.height}` : '自定义尺寸';
  const isSmallIcon = Boolean(info && info.width <= 256 && info.height <= 256);
  const initialCol = collectionOverride || (isSmallIcon ? '导入图标' : '视觉收集');

  return ensureItemFingerprints({
    id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: isSmallIcon && isGenericClipboardName && !nameOverride ? formatClipboardName('剪贴板图标') : baseName,
    kind: isSmallIcon ? 'icon' : 'image',
    format,
    src: dataUrl,
    dimensions,
    collection: initialCol,
    collections: [initialCol],
    starred: false,
    createdAt: Date.now(),
  });
}

async function tryFetchAsDataUrl(url: string): Promise<string | null> {
  if (url.startsWith('data:')) return url;
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4500);
    const res = await fetch(url, { mode: 'cors', signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob.type.startsWith('image/') || blob.size > 8 * 1024 * 1024) {
      return null;
    }
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function parseTextOrUrlToGalleryItem(
  rawText: string,
  collectionOverride?: string,
  nameOverride?: string
): Promise<GalleryItem | null> {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  // 1. Raw SVG code
  if (trimmed.toLowerCase().includes('<svg')) {
    const sanitized = sanitizeSvg(trimmed);
    if (sanitized) {
      const initialCol = collectionOverride || '导入图标';
      return ensureItemFingerprints({
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: nameOverride?.trim() || formatClipboardName('剪贴板图标'),
        kind: 'icon',
        format: 'SVG',
        svgCode: sanitized,
        dimensions: extractSvgDimensions(trimmed),
        collection: initialCol,
        collections: [initialCol],
        starred: false,
        createdAt: Date.now(),
      });
    }
  }

  // 2. HTML snippet containing <img> or <svg>
  if (trimmed.toLowerCase().includes('<img')) {
    const meta = extractHtmlImageMeta(trimmed);
    if (meta.src) {
      return parseTextOrUrlToGalleryItem(meta.src, collectionOverride, nameOverride || meta.alt);
    }
  }

  // 3. Direct image URL or data:image URL
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'data:') {
    return null;
  }

  const info = await readImageInfo(trimmed);
  if (!info && parsedUrl.protocol !== 'data:') {
    // Allow explicit image extensions even if hotlink/slow, reject arbitrary webpage URLs
    const formatCheck = detectUrlFormat(trimmed);
    if (formatCheck === 'URL') {
      return null;
    }
  }

  // Cache external image locally when CORS permits so it survives offline & link expiration
  const cachedDataUrl = await tryFetchAsDataUrl(trimmed);
  const finalSrc = cachedDataUrl || trimmed;

  const isSmallIcon = Boolean(info && info.width <= 256 && info.height <= 256);
  const format = detectUrlFormat(trimmed);
  const initialCol = collectionOverride || (isSmallIcon ? '导入图标' : '网络收集');

  return ensureItemFingerprints({
    id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: nameOverride?.trim() || deriveNameFromUrl(trimmed),
    kind: isSmallIcon || format === 'SVG' ? 'icon' : 'image',
    format,
    src: finalSrc,
    dimensions: info ? `${info.width} × ${info.height}` : '自适应',
    collection: initialCol,
    collections: [initialCol],
    starred: false,
    createdAt: Date.now(),
  });
}

export async function parseClipboardDataToItems(
  clipboardData: DataTransfer,
  collectionOverride?: string,
  nameOverride?: string
): Promise<GalleryItem[]> {
  const html = clipboardData.getData('text/html');
  const htmlMeta = html ? extractHtmlImageMeta(html) : {};

  // 1. Prefer copied image binary (from "Copy Image" in browsers or screenshots)
  const imageFiles: File[] = [];
  if (clipboardData.items && clipboardData.items.length > 0) {
    for (const item of Array.from(clipboardData.items)) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) imageFiles.push(file);
      }
    }
  } else if (clipboardData.files && clipboardData.files.length > 0) {
    for (const file of Array.from(clipboardData.files)) {
      if (file.type.startsWith('image/')) {
        imageFiles.push(file);
      }
    }
  }

  if (imageFiles.length > 0) {
    const parsed = await Promise.all(
      imageFiles.map((file, idx) =>
        parseFileToGalleryItem(file, collectionOverride, idx === 0 ? nameOverride || htmlMeta.alt : undefined)
      )
    );
    const valid = parsed.filter((item): item is GalleryItem => item !== null);
    if (valid.length > 0) return valid;
  }

  // 2. Check HTML <svg> or <img src="...">
  if (htmlMeta.svg) {
    const item = await parseTextOrUrlToGalleryItem(htmlMeta.svg, collectionOverride, nameOverride);
    if (item) return [item];
  }
  if (htmlMeta.src) {
    const item = await parseTextOrUrlToGalleryItem(
      htmlMeta.src,
      collectionOverride,
      nameOverride || htmlMeta.alt
    );
    if (item) return [item];
  }

  // 3. Check plain text (URL or SVG code)
  const plainText = clipboardData.getData('text/plain');
  if (plainText) {
    const item = await parseTextOrUrlToGalleryItem(plainText, collectionOverride, nameOverride);
    if (item) return [item];
  }

  return [];
}

export async function readNavigatorClipboardItems(
  collectionOverride?: string,
  nameOverride?: string
): Promise<GalleryItem[]> {
  if (navigator.clipboard && typeof navigator.clipboard.read === 'function') {
    try {
      const clipboardItems = await navigator.clipboard.read();
      const collected: GalleryItem[] = [];

      for (const clipItem of clipboardItems) {
        let altHint: string | undefined;
        let htmlSrc: string | undefined;

        if (clipItem.types.includes('text/html')) {
          try {
            const htmlBlob = await clipItem.getType('text/html');
            const htmlText = await htmlBlob.text();
            const meta = extractHtmlImageMeta(htmlText);
            altHint = meta.alt;
            htmlSrc = meta.src;
            if (meta.svg) {
              const svgItem = await parseTextOrUrlToGalleryItem(meta.svg, collectionOverride, nameOverride);
              if (svgItem) {
                collected.push(svgItem);
                continue;
              }
            }
          } catch {
            // Ignore HTML read failure
          }
        }

        const imageType = clipItem.types.find((t) => t.startsWith('image/'));
        if (imageType) {
          const blob = await clipItem.getType(imageType);
          const ext = imageType.split('/')[1]?.split('+')[0] || 'png';
          const file = new File([blob], `image.${ext}`, { type: imageType });
          const parsed = await parseFileToGalleryItem(file, collectionOverride, nameOverride || altHint);
          if (parsed) {
            collected.push(parsed);
            continue;
          }
        }

        if (htmlSrc) {
          const fromHtml = await parseTextOrUrlToGalleryItem(
            htmlSrc,
            collectionOverride,
            nameOverride || altHint
          );
          if (fromHtml) {
            collected.push(fromHtml);
            continue;
          }
        }

        if (clipItem.types.includes('text/plain')) {
          const textBlob = await clipItem.getType('text/plain');
          const text = await textBlob.text();
          const fromText = await parseTextOrUrlToGalleryItem(text, collectionOverride, nameOverride);
          if (fromText) {
            collected.push(fromText);
          }
        }
      }

      if (collected.length > 0) return collected;
    } catch {
      // Fallback to readText below if read() permission or format fails
    }
  }

  if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
    const text = await navigator.clipboard.readText();
    const item = await parseTextOrUrlToGalleryItem(text, collectionOverride, nameOverride);
    if (item) return [item];
  }

  return [];
}
