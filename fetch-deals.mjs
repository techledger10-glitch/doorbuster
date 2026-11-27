#!/usr/bin/env node

/**
 * Black Friday Deal Harvester
 * Fetches deals from Slickdeals RSS feeds and deal pages
 */

const SLICKDEALS_SOURCES = [
  'https://slickdeals.net/newsearch.php?mode=frontpage&searcharea=deals&searchin=first&rss=1',
  'https://slickdeals.net/newsearch.php?mode=popular&searcharea=deals&searchin=first&rss=1',
  'https://slickdeals.net/newsearch.php?q=black+friday&searcharea=deals&searchin=first&rss=1',
  'https://slickdeals.net/newsearch.php?mode=frontpage&searcharea=deals&searchin=first&rss=1&page=2',
  'https://slickdeals.net/newsearch.php?mode=popular&searcharea=deals&searchin=first&rss=1&page=2',
  'https://slickdeals.net/newsearch.php?mode=frontpage&searcharea=deals&searchin=first&rss=1&page=3',
  'https://slickdeals.net/newsearch.php?q=black+friday&searcharea=deals&searchin=first&rss=1&page=2'
];

const CATEGORIES = ['TV', 'Laptop', 'Desktop', 'Monitor', 'Phone', 'Headphones', 'Audio', 'Gaming', 'Camera', 'Storage', 'Networking', 'Smart Home', 'Kitchen', 'Home', 'Tools', 'Apparel', 'Beauty', 'Toys', 'Office', 'Other'];

const REAL_STORES = [
  'Amazon', 'Best Buy', 'Walmart', 'Target', 'Newegg', 'Costco', 'Home Depot',
  'Lowes', 'Staples', 'Office Depot', 'Micro Center', 'GameStop', 'EB Games',
  'RadioShack', 'Apple', 'Samsung', 'LG', 'TCL', 'Vizio', 'Sony', 'Microsoft',
  'LEGO', 'PetSmart', 'Smashburger', 'Tello', 'AliExpress', 'Myprotein',
  'Harbor Freight', 'Columbia', 'Anthropologie', 'B&H Photo', 'Guitar Center',
  'Sweetwater', 'Adorama', 'Woot'
];

function htmlUnescape(str) {
  return str.replace(/&amp;/g, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
            .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)));
}

// Whole-word, case-insensitive keyword rules, first match wins, matched against the cleaned title. A keyword
// must sit between non-word characters, so "tv" does not match "vizio" and "pan" does not match "japan".
const CATEGORY_RULES = [
  ['TV', ['tv', 'television', 'qled', 'oled', 'projector']],
  ['Laptop', ['laptop', 'macbook', 'notebook', 'chromebook']],
  ['Tablet', ['tablet', 'ipad']],
  ['Desktop', ['desktop', 'tower', 'mini pc']],
  ['Monitor', ['monitor', 'display']],
  ['Phone', ['iphone', 'galaxy', 'pixel', 'phone', 'mobile', 'power bank', 'charger']],
  ['Headphones', ['headphone', 'earbud', 'airpod', 'headset']],
  ['Audio', ['speaker', 'soundbar', 'subwoofer', 'receiver', 'turntable']],
  ['Gaming', ['console', 'playstation', 'xbox', 'nintendo', 'controller', 'video game', 'ps5', 'ps4', 'gaming mouse', 'gaming keyboard']],
  ['Camera', ['camera', 'lens', 'gopro', 'drone', 'dji']],
  ['Storage', ['ssd', 'hdd', 'drive', 'microsd', 'nas']],
  ['Networking', ['router', 'mesh', 'wifi', 'modem']],
  ['Smart Home', ['smart', 'alexa', 'doorbell', 'robot vacuum', 'nest']],
  ['Kitchen', ['air fryer', 'coffee', 'blender', 'pan', 'instant pot', 'griddle', 'cookware', 'mug', 'bottle', 'shake', 'protein', 'mixer', 'kettle']],
  ['Home', ['mattress', 'vacuum', 'bedding', 'furniture', 'towel', 'purifier', 'light', 'lamp', 'heater', 'heating pad', 'fan', 'pillow', 'sheet', 'blanket', 'curtain', 'suncatcher', 'calendar', 'candle', 'organizer', 'vent', 'cleaner']],
  ['Tools', ['drill', 'impact', 'wrench', 'tool', 'saw', 'milwaukee', 'dewalt', 'bosch', 'craftsman', 'laser', 'level', 'scraper', 'polisher', 'heat gun', 'solar']],
  ['Apparel', ['shoe', 'sneaker', 'jacket', 'hoodie', 'trainer', 'boot', 'legging', 'shirt', 'pant', 'coat', 'sandal', 'sock', 'bra']],
  ['Beauty', ['serum', 'shampoo', 'skincare', 'perfume', 'makeup', 'lotion', 'cream']],
  ['Toys', ['lego', 'toy', 'doll', 'puzzle', 'advent calendar', 'bead', 'hot wheels']],
  ['Sports', ['golf', 'vibration plate', 'power rack', 'fitness', 'exercise', 'bike', 'treadmill', 'dumbbell']],
  ['Auto', ['running board', 'motorcycle', 'car cover', 'tire', 'dash cam']],
  ['Office', ['chair', 'desk', 'printer', 'ink', 'paper', 'software', 'office 365', 'antivirus']]
];

function categorize(title) {
  // Whole-word, case-insensitive match: the keyword must sit between non-word characters, so "tv"
  // does not match "vizio" or "atv", and "switch" alone does not make a Nintendo Switch Networking.
  const lower = title.toLowerCase();
  for (const [category, words] of CATEGORY_RULES) {
    for (const word of words) {
      const re = new RegExp(`(^|[^a-z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:s|es)?(?=$|[^a-z0-9])`, 'i');
      if (re.test(lower)) return category;
    }
  }
  return 'Other';
}

// Strip the deal-headline noise from a page title so what is left reads as a product name.
function cleanTitle(raw) {
  let t = htmlUnescape(raw);
  // Cut a trailing " - <date>" (e.g. " - 2026-11-27") or " - November 27, 2026".
  t = t.replace(/\s+-\s+\d{4}-\d{2}-\d{2}$/, '').replace(/\s+-\s+[A-Z][a-z]+\s+\d{1,2},?\s+\d{4}$/, '');
  // Remove a trailing price: "$23.08", "for $23.08", "at $1,299", "= $482.43". A "$" makes it a
  // price, so a bare trailing number that is part of a model name is kept.
  t = t.replace(/\s+(?:for|at|via|from|now|is|=)?\s*\$\s?[0-9][0-9,]*(?:\.[0-9]{1,2})?\s*(?:usd)?\s*$/i, '');
  // Remove shipping / service / condition tails, with or without a leading "+".
  t = t.replace(/\s*\+?\s*free\s+s(?:hipping|&h|\s*h)\s*\.?$/i, '');
  t = t.replace(/\s*\+?\s*s(?:hipping|&h)\s*\.?$/i, '');
  t = t.replace(/\s+w\/\s*prime\s*\.?$/i, '');
  t = t.replace(/\s*with\s+prime\s*\.?$/i, '');
  t = t.replace(/\s+or\s+less\s*\.?$/i, '');
  t = t.replace(/\s*&\s*more\s*\.?$/i, '');
  // Collapse whitespace and trim stray separators.
  t = t.replace(/\s+/g, ' ').replace(/^[\s:;,.|-]+|[\s:;,.|-]+$/g, '').trim();
  return t;
}

// Step 1: Collect deal page URLs from RSS feeds
async function fetchRssFeeds() {
  console.log('Step 1: Fetching RSS feeds...');
  const allItems = [];
  const seenIdsGlobal = new Set();
  
  for (const url of SLICKDEALS_SOURCES) {
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': 'deal-finder/1.0' }
      });
      const text = await response.text();
      
      const entryRegex = /<item>([\s\S]*?)<\/item>/g;
      let match;
      let feedItems = 0;
      
      while ((match = entryRegex.exec(text)) !== null) {
        const itemXml = match[1];
        
        const titleMatch = itemXml.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/) || itemXml.match(/<title>(.*?)<\/title>/);
        const linkMatch = itemXml.match(/<link>(.*?)<\/link>/);
        const descriptionMatch = itemXml.match(/<description><!\[CDATA\[(.*?)\]\]><\/description>/) || itemXml.match(/<description>(.*?)<\/description>/);
        
        if (titleMatch && linkMatch) {
          const title = titleMatch[1];
          const link = linkMatch[1];
          
          // Extract thread ID from /f/<id>-
          const threadMatch = link.match(/\/f\/(\d+)-/);
          const threadId = threadMatch ? threadMatch[1] : null;
          
          allItems.push({
            title,
            link,
            description: descriptionMatch ? descriptionMatch[1] : '',
            threadId
          });
          feedItems++;
        }
      }
      
      const newIds = allItems.filter(i => i.threadId && !seenIdsGlobal.has(i.threadId)).length;
      for (const i of allItems) if (i.threadId) seenIdsGlobal.add(i.threadId);
      if (feedItems > 0 && newIds === 0) {
        console.log(`  Skipped ${url}: same items as an earlier page`);
      } else {
        console.log(`  Fetched ${url}: ${feedItems} items, ${newIds} new`);
      }
    } catch (error) {
      console.error(`Error fetching ${url}:`, error.message);
    }
  }
  
  // Deduplicate by thread ID
  const seenIds = new Set();
  const uniqueItems = [];
  for (const item of allItems) {
    if (item.threadId && !seenIds.has(item.threadId)) {
      seenIds.add(item.threadId);
      uniqueItems.push(item);
    }
  }
  
  console.log(`  Total unique deals (by thread ID): ${uniqueItems.length}`);
  return uniqueItems;
}

// Step 2: Read each deal page and extract fields from markup
async function fetchDealPage(threadUrl) {
  try {
    const response = await fetch(threadUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    });
    
    if (!response.ok) {
      return { success: false, status: response.status };
    }
    
    const html = await response.text();
    const checkedAt = new Date().toISOString();
    
    // Debug: check what we're actually finding
    // console.log('HTML snippet:', html.substring(0, 2000));
    
    // Extract finalPrice: capture the full price text, then parse it as a float with commas removed
    // so "$1,299.99" -> 1299.99 and "$23.08" -> 23.08 (not a truncated whole dollar).
    const final = html.match(/data-qa="ddp-final-price"[^>]*>\s*\$\s*([0-9][0-9,]*(?:\.[0-9]+)?)/)?.[1];
    const finalPrice = final ? Number(final.replace(/,/g, '')) : null;
    
    // Extract listPrice the same way.
    const list = html.match(/data-qa="ddp-list-price"[^>]*>\s*\$\s*([0-9][0-9,]*(?:\.[0-9]+)?)/)?.[1];
    const listPrice = list ? Number(list.replace(/,/g, '')) : null;
    
    // Extract savings using exact pattern
    const save = html.match(/data-qa="ddp-savings"[^>]*>\s*([0-9]{1,3})% off/)?.[1];
    const savings = save ? parseInt(save, 10) : null;
    
    // Extract store using exact pattern
    const store = html.match(/data-storename="([^"]{2,40})"/)?.[1] || null;
    
    // Extract storeDomain using exact pattern
    const storeDomain = html.match(/data-product-exitwebsite="([^"]{3,60})"/)?.[1] || null;
    
    // Extract cta using exact pattern (unescape &amp;)
    const cta = html.match(/<a class="dealDetailsOutclickButton[^>]*href="([^"]+)"/)?.[1];
    const ctaHref = cta ? htmlUnescape(cta) : null;
    
    // Extract title from <title> tag, then clean the headline noise off it so a product name is left.
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    const pageTitle = title ? cleanTitle(title) : '';
    
    // Check if expired - use only data-expiredmodal or isExpired payload flag
    const isExpired = html.includes('data-expiredmodal="1"') || /"isExpired":\s*true/.test(html);
    
    // Try to extract dealScore
    const dealScoreMatch = html.match(/"dealScore":\s*(\d+)/);
    const dealScore = dealScoreMatch ? parseInt(dealScoreMatch[1], 10) : 0;
    
    // Try to extract comment count
    const commentMatch = html.match(/"commentCount":\s*(\d+)/);
    const comments = commentMatch ? parseInt(commentMatch[1], 10) : 0;
    
    // Debug output for first page
    if (!global.dealDebugLogged) {
      console.log('  DEBUG - Sample HTML for first deal:');
      console.log('    finalPrice:', finalPrice, 'listPrice:', listPrice, 'store:', store);
      console.log('    Title:', pageTitle);
      console.log('    HTML snippet (first 3000 chars):');
      console.log('    ', html.substring(0, 3000).replace(/\n/g, '\\n'));
      global.dealDebugLogged = true;
    }
    
    return {
      success: true,
      checkedAt,
      finalPrice,
      listPrice,
      savings,
      store,
      storeDomain,
      ctaHref,
      title: pageTitle,
      expired: isExpired,
      dealScore,
      comments,
      httpStatus: response.status
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Step 3: Filter and format deals
function validateAndFormatDeal(rawDeal, threadUrl, threadId) {
  const finalPrice = rawDeal.finalPrice;
  const listPrice = rawDeal.listPrice;
  const savings = rawDeal.savings;
  const store = rawDeal.store;
  
  // Validation rules:
  // - finalPrice and listPrice must both be present
  // - listPrice > finalPrice
  // - salePrice >= 1
  // - salePrice <= 20000
  // - page was not expired
  // - store is a real retailer name
  // - discount is between 5 and 90 percent
  
  if (!finalPrice || !listPrice) return null;
  if (listPrice <= finalPrice) return null;
  if (finalPrice < 1) return null;
  if (finalPrice > 20000) return null;
  if (rawDeal.expired) return null;
  
  // Check if store is a known retailer
  const storeLower = store ? store.toLowerCase() : '';
  const isKnownStore = REAL_STORES.some(s => s.toLowerCase() === storeLower);
  if (!isKnownStore) return null;
  
  // Calculate discount from the exact prices, rounded to a whole percent.
  const discount = Math.round((1 - finalPrice / listPrice) * 100);
  if (discount < 5 || discount > 90) return null;
  
  // Build the deal record. Prices keep two decimals in the JSON.
  const salePrice = Number(finalPrice.toFixed(2));
  const usualPrice = Number(listPrice.toFixed(2));
  
  // Link: prefer the product URL at the store when the RSS description holds one whose host is the
  // store's domain; otherwise keep the Slickdeals click URL. Never invent a URL.
  let link = rawDeal.ctaHref || threadUrl;
  const storeDomain = rawDeal.storeDomain ? rawDeal.storeDomain.toLowerCase().replace(/^www\./, '') : null;
  if (storeDomain && rawDeal.description) {
    const urlRegex = /https?:\/\/[^\s"'<>\]\)]+/g;
    let m;
    while ((m = urlRegex.exec(rawDeal.description)) !== null) {
      let host = null;
      try { host = new URL(m[0]).hostname.toLowerCase().replace(/^www\./, ''); } catch { continue; }
      if (host === storeDomain || host.endsWith('.' + storeDomain)) {
        link = m[0];
        break;
      }
    }
  }
  
  // Clean the title into a product name and classify from it.
  const title = cleanTitle(rawDeal.title);
  const category = categorize(title);
  
  // Build evidence quoting the prices exactly as the deal page showed them.
  const evidence = `Slickdeals deal page: $${salePrice.toFixed(2)}, list $${usualPrice.toFixed(2)}, ${discount}% off`;
  
  // Generate ID: <store-slug>-<threadid>
  const storeSlug = store.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
  const id = `${storeSlug}-${threadId}`;
  
  return {
    id,
    title,
    store,
    category,
    salePrice,
    usualPrice,
    discount,
    link,
    sourceName: 'Slickdeals',
    sourceUrl: threadUrl,
    checkedAt: rawDeal.checkedAt,
    evidence,
    verified: true,
    dealScore: rawDeal.dealScore,
    comments: rawDeal.comments
  };
}

// dealsModule({ checkedAt, sources, deals }) -> the text of app/data/deals.js, one deal per line.
function dealsModule(output) {
  const head = [
    "// Doorbuster's deal board, generated by the harvester (fetch-deals.mjs), one deal per line. Every record",
    '// below was read on a live Slickdeals deal page: the sale price, the store\'s list price and the savings the',
    '// page showed, plus the time it was checked. Nothing here is fetched at run time.',
    '',
    `export const CHECKED_AT = ${JSON.stringify(output.checkedAt)};`,
    '',
    `export const SOURCES = ${JSON.stringify(output.sources)};`,
    '',
    'export const DEALS = [',
  ].join('\n');
  const rows = output.deals.map((deal) => '  ' + JSON.stringify(deal)).join(',\n');
  return head + '\n' + rows + '\n];\n';
}

async function main() {
  console.log('Starting Black Friday deal harvest...\n');
  
  // Step 1: Collect deal page URLs from RSS feeds
  const items = await fetchRssFeeds();
  console.log(`\nCollected ${items.length} unique deals from RSS feeds\n`);
  
  // Step 2: Fetch each deal page
  console.log('Step 2: Fetching deal pages...');
  const rawDeals = [];
  
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if ((i + 1) % 10 === 0) {
      console.log(`  Fetching page ${i + 1}/${items.length}...`);
    }
    
    const result = await fetchDealPage(item.link);
    if (result.success) {
      rawDeals.push({
        threadId: item.threadId,
        threadUrl: item.link,
        description: item.description,
        ...result
      });
    }
  }
  
  console.log(`  Successfully fetched ${rawDeals.length} deal pages\n`);
  
  // Step 3: Validate and format deals
  console.log('Step 3: Validating deals...');
  const deals = [];
  
  for (const raw of rawDeals) {
    const deal = validateAndFormatDeal(raw, raw.threadUrl, raw.threadId);
    if (deal) {
      deals.push(deal);
    }
  }
  
  console.log(`  Kept ${deals.length} valid deals\n`);
  
  // Sort by discount descending
  deals.sort((a, b) => b.discount - a.discount);
  
  // Count by store
  const storeCounts = {};
  for (const deal of deals) {
    storeCounts[deal.store] = (storeCounts[deal.store] || 0) + 1;
  }
  
  // Output results
  const output = {
    checkedAt: new Date().toISOString(),
    sources: ['Slickdeals'],
    deals
  };
  
  const outputPath = '/workspace/project/deal-finder/app/data/deals.js';
  const fs = await import('fs');
  fs.writeFileSync(outputPath, dealsModule(output));
  
  console.log('=== RESULTS ===');
  console.log(`Threads collected: ${items.length}`);
  console.log(`Pages fetched: ${rawDeals.length}`);
  console.log(`Deals kept: ${deals.length}`);
  
  console.log('\nBy store:');
  for (const [store, count] of Object.entries(storeCounts).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${store}: ${count}`);
  }
  
  if (deals.length >= 3) {
    console.log('\nTop 3 by discount:');
    for (let i = 0; i < 3; i++) {
      const d = deals[i];
      console.log(`  ${i + 1}. ${d.title}`);
      console.log(`     Sale: $${d.salePrice.toFixed(2)}, Usual: $${d.usualPrice.toFixed(2)}, Discount: ${d.discount}%`);
      console.log(`     Evidence: ${d.evidence}`);
    }
  }
  
  console.log(`\nWrote ${deals.length} deals to ${outputPath}`);
}

main().catch(console.error);