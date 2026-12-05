/**
 * Crawlers, link previewers, headless browsers and scripts, from the user
 * agent (read, never stored). The usage log files them as 'bot'; the A/B
 * test serves them like anyone and counts nothing for them.
 *
 * Every pattern is a whole crawler or tool name (bounded at both ends), or a
 * crawler's own way of writing its name (`…bot/1.0`, `…bot;`, a `+http` info
 * address), so a phone whose model name ends in "bot" (CUBOT) is a browser.
 * An empty user agent is automated.
 */
const AUTOMATED = new RegExp(
  [
    // Search, AI and SEO crawlers, and link previewers, by name.
    String.raw`\b(?:googlebot|google-inspectiontool|googleother|google-extended|storebot-google|adsbot-google|mediapartners-google|apis-google|feedfetcher-google|google-read-aloud|bingbot|bingpreview|msnbot|adidxbot|slurp|duckduckbot|baiduspider|yandex(?:bot|images|mobilebot)|exabot|seznambot|yeti|petalbot|applebot|amazonbot|bytespider|gptbot|chatgpt-user|oai-searchbot|claudebot|claude-web|anthropic-ai|perplexitybot|ccbot|cohere-ai|ahrefsbot|semrushbot|mj12bot|dotbot|rogerbot|blexbot|dataforseobot|screaming frog|facebookexternalhit|facebookcatalog|facebot|meta-externalagent|twitterbot|linkedinbot|slackbot|slack-imgproxy|discordbot|telegrambot|whatsapp|skypeuripreview|pinterestbot|redditbot|embedly|iframely|vkshare|w3c_validator|outbrain|qwantify|ia_archiver|archive\.org_bot|uptimerobot|pingdom)\b`,
    // Tools and headless browsers.
    String.raw`\b(?:headlesschrome|lighthouse|chrome-lighthouse|phantomjs|puppeteer|playwright|selenium|curl|wget|python-requests|python-urllib|aiohttp|httpx|go-http-client|okhttp|java|libwww-perl|node-fetch|axios|undici|postmanruntime|insomnia)\b`,
    // A crawler's own signature: a name ending in bot, crawler or spider followed by a version or semicolon, a lone
    // word "bot", or an info address.
    String.raw`[a-z](?:bot|crawler|spider)(?:/\d|;)`,
    String.raw`\b(?:bot|crawler|spider)\b`,
    String.raw`\+https?://`,
  ].join('|'),
  'i'
);

export function isAutomated(userAgent: string | null): boolean {
  return !userAgent || AUTOMATED.test(userAgent);
}
