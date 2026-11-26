import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

const PORT = process.env.CONTROL_PLANE_PORT
  ? Number(process.env.DEFAULT_APP_PORT) || 3000
  : Number(process.env.PORT) || 3000;

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/client-config', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    googleMapsApiKey:
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      '',
  });
});

interface TicketLookupRequest {
  name?: string;
  address?: string;
  city?: string;
  country?: string;
  category?: string;
  websiteURI?: string;
  googlePriceLevel?: string;
}

interface TicketLookupResult {
  isFree: boolean | null;
  priceSummary: string | null;
  ticketUrl: string | null;
  sourceUrls: string[];
}

const ticketCache = new Map<string, TicketLookupResult>();

function stripHtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&euro;/gi, '€')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function findTicketLinkInHtml(html: string, baseUrl: string): string | null {
  const linkRegex = /<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  const keywords = [
    'ingresso',
    'ingressos',
    'bilheteria',
    'ticket',
    'tickets',
    'biglietti',
    'billets',
    'entrada',
    'entradas',
    'admission',
    'comprar',
    'buy-tickets',
    'book-now',
    'tarifas',
  ];

  let match: RegExpExecArray | null;
  while ((match = linkRegex.exec(html)) !== null) {
    const rawHref = match[1].trim();
    const anchorText = stripHtmlToText(match[2]).toLowerCase();
    const combined = `${rawHref.toLowerCase()} ${anchorText}`;

    if (
      rawHref.startsWith('mailto:') ||
      rawHref.startsWith('tel:') ||
      rawHref.startsWith('javascript:')
    ) {
      continue;
    }

    if (keywords.some((kw) => combined.includes(kw))) {
      try {
        const resolved = new URL(rawHref, baseUrl);
        if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
          return resolved.toString();
        }
      } catch {
        // Ignore malformed relative hrefs
      }
    }
  }
  return null;
}

function extractAdmissionInfoFromText(text: string): {
  isFree: boolean | null;
  priceSummary: string | null;
} {
  const lower = text.toLowerCase();

  const freePatterns = [
    /\bentrada gratuita\b/,
    /\bentrada franca\b/,
    /\bingresso gratuito\b/,
    /\bacesso gratuito\b/,
    /\bfree admission\b/,
    /\bfree entry\b/,
    /\bingresso gratuito\b/,
    /\bingresso libero\b/,
    /\bentree gratuite\b/,
    /\bentrée gratuite\b/,
    /\bacceso gratuito\b/,
  ];

  if (freePatterns.some((re) => re.test(lower))) {
    return { isFree: true, priceSummary: 'Entrada gratuita' };
  }

  // Look for ticket/admission price mentions close to admission keywords
  const priceContextRegex =
    /(?:ingresso|entrada|bilhete|ticket|admission|inteira|adult|biglietto|tarifa)[^.]{0,60}?(R\$\s?\d+(?:[.,]\d{2})?|€\s?\d+(?:[.,]\d{2})?|\d+(?:[.,]\d{2})?\s?€|US\$\s?\d+(?:[.,]\d{2})?|£\s?\d+(?:[.,]\d{2})?|\$\s?\d+(?:[.,]\d{2})?)/i;
  const priceMatch = text.match(priceContextRegex);
  if (priceMatch && priceMatch[1]) {
    return {
      isFree: false,
      priceSummary: `Média a partir de ${priceMatch[1].trim()}`,
    };
  }

  return { isFree: null, priceSummary: null };
}

async function fetchHtmlSafely(url: string): Promise<string | null> {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;

    const resp = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(4000),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; RumoGuiaBot/1.0; +https://maps.google.com)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });

    if (!resp.ok) return null;
    const contentType = resp.headers.get('content-type') || '';
    if (!contentType.includes('text/html')) return null;

    const raw = await resp.text();
    return raw.slice(0, 250000);
  } catch {
    return null;
  }
}

app.post('/api/place-ticket-info', async (req, res) => {
  const body = (req.body || {}) as TicketLookupRequest;
  const name = (body.name || '').trim();
  const websiteURI = (body.websiteURI || '').trim();
  const googlePriceLevel = (body.googlePriceLevel || '').trim();

  if (!name) {
    return res.status(400).json({ error: 'Nome do local é obrigatório.' });
  }

  const cacheKey = `${name.toLowerCase()}|${websiteURI}|${googlePriceLevel}`;
  const cached = ticketCache.get(cacheKey);
  if (cached) {
    return res.json(cached);
  }

  let isFree: boolean | null = googlePriceLevel === 'FREE' ? true : null;
  let priceSummary: string | null =
    googlePriceLevel === 'FREE' ? 'Entrada gratuita' : null;
  let ticketUrl: string | null = websiteURI || null;
  const sourceUrls: string[] = [];

  if (websiteURI) {
    sourceUrls.push(websiteURI);
    const html = await fetchHtmlSafely(websiteURI);
    if (html) {
      const discoveredTicketLink = findTicketLinkInHtml(html, websiteURI);
      if (discoveredTicketLink) {
        ticketUrl = discoveredTicketLink;
        if (!sourceUrls.includes(discoveredTicketLink)) {
          sourceUrls.push(discoveredTicketLink);
        }
      }

      if (isFree === null || !priceSummary) {
        const plain = stripHtmlToText(html);
        const extracted = extractAdmissionInfoFromText(plain);
        if (extracted.isFree !== null) isFree = extracted.isFree;
        if (extracted.priceSummary) priceSummary = extracted.priceSummary;

        // If we found a dedicated ticket page and still no price, check that page once
        if (
          discoveredTicketLink &&
          discoveredTicketLink !== websiteURI &&
          !priceSummary
        ) {
          const ticketHtml = await fetchHtmlSafely(discoveredTicketLink);
          if (ticketHtml) {
            const ticketPlain = stripHtmlToText(ticketHtml);
            const ticketExtracted = extractAdmissionInfoFromText(ticketPlain);
            if (ticketExtracted.isFree !== null) isFree = ticketExtracted.isFree;
            if (ticketExtracted.priceSummary) {
              priceSummary = ticketExtracted.priceSummary;
            }
          }
        }
      }
    }
  }

  const result: TicketLookupResult = {
    isFree,
    priceSummary,
    ticketUrl,
    sourceUrls,
  };

  ticketCache.set(cacheKey, result);
  return res.json(result);
});

async function startServer() {
  const distDir = path.resolve(__dirname, 'dist');
  const distIndex = path.join(distDir, 'index.html');
  const isProd =
    process.env.NODE_ENV === 'production' ||
    (process.env.NODE_ENV !== 'development' && fs.existsSync(distIndex));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      if (fs.existsSync(distIndex)) {
        res.sendFile(distIndex);
      } else {
        res.status(404).send('Build não encontrado.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rumo & Guia server running at http://0.0.0.0:${PORT}`);
  });
}

void startServer();
