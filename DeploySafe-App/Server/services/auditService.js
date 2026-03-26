const lighthouse = require('lighthouse');
const chromeLauncher = require('chrome-launcher');

/**
 * Runs the full audit suite (Security Headers + Lighthouse Performance)
 * and updates Supabase asynchronously.
 * 
 * @param {string} scanId - The UUID of the scan record in Supabase
 * @param {string} url - The target URL to audit
 * @param {object} supabase - The authenticated Supabase Admin client
 */
const runAudit = async (scanId, url, supabase) => {
  let chrome;

  try {
    // 1. UPDATE STATUS -> PROCESSING
    await supabase
      .from('scans')
      .update({ status: 'processing' })
      .eq('id', scanId);

    console.log(`[Audit ${scanId}] Status: Processing...`);

    // --- A. SECURITY AUDIT (HTTP HEADERS) ---
    // We do this manually because Lighthouse doesn't emphasize specific security headers enough.
    const securityResults = await runSecurityCheck(url);


    // --- B. PERFORMANCE AUDIT (LIGHTHOUSE) ---
    // Launch Headless Chrome
    // Note: On a Linux server (like Render/Heroku), you may need specific buildpacks
    // or the '--no-sandbox' flag if running as root.
    chrome = await chromeLauncher.launch({
      chromeFlags: ['--headless', '--disable-gpu', '--no-sandbox']
    });

    const options = {
      logLevel: 'error', // Keep logs clean
      output: 'json',
      onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
      port: chrome.port
    };

    const runnerResult = await lighthouse(url, options);
    const report = runnerResult.lhr;

    // Extract high-level scores (0 to 1 scale converted to 0-100)
    const auditData = {
      performance: report.categories.performance.score * 100,
      accessibility: report.categories.accessibility.score * 100,
      seo: report.categories.seo.score * 100,
      security: securityResults.score, // Use our manual security score
      details: {
        security_headers: securityResults.details,
        metrics: {
          fcp: report.audits['first-contentful-paint'].displayValue,
          lcp: report.audits['largest-contentful-paint'].displayValue,
          tti: report.audits['interactive'].displayValue,
        }
      }
    };

    // 2. UPDATE STATUS -> COMPLETED (Save Results)
    const { error } = await supabase
      .from('scans')
      .update({ 
        status: 'completed', 
        results: auditData 
      })
      .eq('id', scanId);

    if (error) throw error;

    console.log(`[Audit ${scanId}] Completed Successfully. Perf: ${auditData.performance}`);

  } catch (error) {
    console.error(`[Audit ${scanId}] FAILED:`, error.message);
    
    // 3. UPDATE STATUS -> FAILED
    await supabase
      .from('scans')
      .update({ 
        status: 'failed',
        results: { error: error.message } // Store error so user knows why
      })
      .eq('id', scanId);

  } finally {
    // ALWAYS kill Chrome, otherwise your server memory will explode
    if (chrome) {
      await chrome.kill();
    }
  }
};

/**
 * Helper: Analyzes HTTP Headers for Security Best Practices
 */
async function runSecurityCheck(targetUrl) {
  try {
    const response = await fetch(targetUrl, { method: 'GET' }); // Fetch the page
    const headers = response.headers;

    const checks = {
      'Strict-Transport-Security': headers.get('strict-transport-security'),
      'Content-Security-Policy': headers.get('content-security-policy'),
      'X-Frame-Options': headers.get('x-frame-options'),
      'X-Content-Type-Options': headers.get('x-content-type-options'),
      'Referrer-Policy': headers.get('referrer-policy')
    };

    // Calculate a basic score (20 points per header found)
    let score = 0;
    Object.values(checks).forEach(val => {
      if (val) score += 20;
    });

    return {
      score: score,
      details: checks
    };
  } catch (e) {
    console.error("Security check failed:", e);
    return { score: 0, details: { error: "Could not fetch headers" } };
  }
}

module.exports = { runAudit };