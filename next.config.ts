import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

/**
 * Content-Security-Policy. Whitelists exactly the third parties this site loads (Google
 * reCAPTCHA v3 (google.com/gstatic.com), GA4 (googletagmanager/google-analytics), and Supabase
 * Storage media) and blocks everything else, plus clickjacking (frame-ancestors), <base> hijack
 * (base-uri), plugin/object embeds (object-src none) and off-site form posts (form-action).
 *
 * 'unsafe-inline'/'unsafe-eval' are required by Next's hydration scripts, the GA4 init snippet and
 * the Payload admin UI; full nonce-based CSP isn't compatible with the Payload admin, so this is the
 * strongest CSP that doesn't break the dashboard. img-src allows any https for CMS-managed images.
 */
const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "form-action 'self'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.google.com https://www.gstatic.com https://www.googletagmanager.com https://www.google-analytics.com https://*.clarity.ms",
  "connect-src 'self' https://www.google.com https://www.google-analytics.com https://region1.google-analytics.com https://*.clarity.ms https://c.bing.com https://*.supabase.co https://*.supabase.com",
  "frame-src 'self' https://www.google.com https://recaptcha.google.com",
  "worker-src 'self' blob:",
].join('; ')

// Baseline security headers (the audit flagged missing HSTS et al.). HSTS only takes
// effect over HTTPS, which Vercel serves. X-Frame SAMEORIGIN keeps Payload's live-preview
// iframe (same origin) working while blocking external framing/clickjacking.
const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  // No `preload` on purpose: the cPanel email subdomains (mail./webmail.) must stay flexible,
  // and HSTS preload is effectively irreversible. includeSubDomains is safe (cPanel AutoSSL covers them).
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
]

const nextConfig: NextConfig = {
  // Next 16 streams metadata into <body> for clients it does not recognise as bots, and ISR can
  // then serve that copy to Google too. A canonical outside <head> is ignored, so every client
  // gets blocking metadata in <head>.
  htmlLimitedBots: /.*/,
  poweredByHeader: false,
  async headers() {
    const noindex = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }]
    return [
      { source: '/:path*', headers: securityHeaders },
      // Hidden newsletters and their photos (never indexed, even if a link leaks).
      { source: '/n/:path*', headers: noindex },
      { source: '/images/private/:path*', headers: noindex },
    ]
  },
  /**
   * /admissions used to be a separate page whose hero button and form both requested the gated
   * fee sheet. Parents reaching it from old links or the footer ended up in the fee flow instead
   * of registering, so the page is gone and the URL sends them straight to the form. Permanent,
   * so the ranking the old URL earned transfers to /register.
   */
  async redirects() {
    return [{ source: '/admissions', destination: '/register', permanent: true }]
  },
  // The admission PDF reads its template and fonts with fs at run time; tracing cannot see that.
  // Includes both the Payload API (staff download) and the public form routes (email attachment).
  outputFileTracingIncludes: { '/**': ['./src/assets/**'] },
  experimental: {
    serverActions: {
      // The /careers form posts a CV through a server action, and Next caps action bodies at 1 MB
      // by default. The action itself rejects anything over 5 MB with a readable message; this
      // ceiling sits just above that so a 5 MB CV reaches the check instead of dying in transit.
      bodySizeLimit: '6mb',
    },
  },
  images: {
    localPatterns: [
      {
        pathname: '/api/media/file/**',
      },
      {
        pathname: '/images/**',
      },
      {
        // Hero poster (HeroBlock bgPoster) lives under /public/video, and Next 16 blocks any
        // local image path not explicitly allowed here.
        pathname: '/video/**',
      },
    ],
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
