#!/usr/bin/env node

/**
 * Black Friday Deal Harvester
 * Fetches deals from Slickdeals RSS feeds and deal pages
 */

const SLICKDEALS_SOURCES = [
  'https://slickdeals.net/newsearch.php?mode=frontpage&searcharea=deals&searchin=first&rss=1',
  'https://slickdeals.net/newsearch.php?mode=popular&searcharea=deals&searchin=first&rss=1',
  'https://slickdeals.net/newsearch.php?q=black+friday&searcharea=deals&searchin=first&rss=1'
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

function categorize(title) {
  const lower = title.toLowerCase();
  if (lower.includes('tv') || lower.includes('television')) return 'TV';
  if (lower.includes('laptop')) return 'Laptop';
  if (lower.includes('desktop')) return 'Desktop';
  if (lower.includes('monitor')) return 'Monitor';
  if (lower.includes('phone') || lower.includes('iphone') || lower.includes('android')) return 'Phone';
  if (lower.includes('headphone')) return 'Headphones';
  if (lower.includes('audio') || lower.includes('speaker') || lower.includes('headset')) return 'Audio';
  if (lower.includes('gaming') || lower.includes('game') || lower.includes('xbox') || lower.includes('playstation') || lower.includes('nintendo')) return 'Gaming';
  if (lower.includes('camera')) return 'Camera';
  if (lower.includes('storage') || lower.includes('ssd') || lower.includes('hdd') || lower.includes('usb')) return 'Storage';
  if (lower.includes('network') || lower.includes('router') || lower.includes('switch')) return 'Networking';
  if (lower.includes('smart home') || lower.includes('home assistant')) return 'Smart Home';
  if (lower.includes('kitchen') || lower.includes('blender') || lower.includes('coffee')) return 'Kitchen';
  if (lower.includes('home ') || lower.includes('home office')) return 'Home';
  if (lower.includes('tool') || lower.includes('drill')) return 'Tools';
  if (lower.includes('apparel') || lower.includes('clothing') || lower.includes('shirt')) return 'Apparel';
  if (lower.includes('beauty') || lower.includes('cosmetic')) return 'Beauty';
  if (lower.includes('toy') || lower.includes('toys')) return 'Toys';
  if (lower.includes('office') || lower.includes('desk') || lower.includes('chair')) return 'Office';
  return 'Other';
}

// Step 1: Collect deal page URLs from RSS feeds
async function fetchRssFeeds() {
  console.log('Step 1: Fetching RSS feeds...');
  const allItems = [];
  
  for (const url of SLICKDEALS_SOURCES) {
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': 'deal-finder/1.0' }
      });
      const text = await response.text();
      
      const entryRegex = /<item>([\s\S]*?)<\/item>/g;
      let match;
      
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
        }
      }
      
      console.log(`  Fetched ${url}: found ${allItems.length} items so far`);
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
    
    // Extract finalPrice using exact pattern
    const final = html.match(/data-qa="ddp-final-price"[^>]*>\s*\$([0-9][0-9,]*\.?[0-9]*)/)?.[1];
    const finalPrice = final ? parseFloat(final.replace(/,/g, '')) : null;
    
    // Extract listPrice using exact pattern
    const list = html.match(/data-qa="ddp-list-price"[^>]*>\s*\$([0-9][0-9,]*\.?[0-9]*)/)?.[1];
    const listPrice = list ? parseFloat(list.replace(/,/g, '')) : null;
    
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
    
    // Extract title from <title> tag using exact pattern
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    let pageTitle = title ? htmlUnescape(title) : '';
    // Cut at " - " when it looks like a date (e.g., " - 2026-11-26")
    const dateCutMatch = pageTitle.match(/\s+-\s+\d{4}-\d{2}-\d{2}$/) || pageTitle.match(/\s+-\s+\d{4}-\d{2}$/);
    if (dateCutMatch) {
      pageTitle = pageTitle.substring(0, dateCutMatch.index).trim();
    }
    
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
  
  // Calculate discount
  const discount = Math.round((1 - finalPrice / listPrice) * 100);
  if (discount < 5 || discount > 90) return null;
  
  // Build the deal record
  const salePrice = finalPrice;
  const usualPrice = listPrice;
  
  // Use ctaHref as link, or fall back to product URL from description
  let link = rawDeal.ctaHref || threadUrl;
  
  // Determine category from title
  const category = categorize(rawDeal.title);
  
  // Build evidence
  const evidence = `Slickdeals deal page: $${finalPrice.toFixed(2)}, list $${listPrice.toFixed(2)}, ${discount}% off`;
  
  // Generate ID: <store-slug>-<threadid>
  const storeSlug = store.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
  const id = `${storeSlug}-${threadId}`;
  
  return {
    id,
    title: rawDeal.title,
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
  
  const outputPath = '/workspace/project/deal-finder/app/data/deals.json';
  const fs = await import('fs');
  fs.writeFileSync(outputPath, JSON.stringify([output], null, 2));
  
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