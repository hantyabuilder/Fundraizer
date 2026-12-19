import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSessionEntry,
  getRedirectUri,
  getSessionEntry,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveSessionEntry,
  type SessionEntry,
} from './server/oauthHelpers.ts';

const GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_ADS_API_BASE = 'https://googleads.googleapis.com/v19';
const GOOGLE_ADS_SCOPE = 'https://www.googleapis.com/auth/adwords';

const CUSTOMER_ID_REGEX = /^\d{10}$/;
const CAMPAIGN_ID_REGEX = /^\d{1,20}$/;

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

function getMissingSecrets(): string[] {
  const missing: string[] = [];
  if (!process.env['GOOGLE_ADS_CLIENT_ID']) missing.push('GOOGLE_ADS_CLIENT_ID');
  if (!process.env['GOOGLE_ADS_CLIENT_SECRET']) {
    missing.push('GOOGLE_ADS_CLIENT_SECRET');
  }
  if (!process.env['GOOGLE_ADS_DEVELOPER_TOKEN']) {
    missing.push('GOOGLE_ADS_DEVELOPER_TOKEN');
  }
  return missing;
}

function normalizeCustomerId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const digits = raw.replace(/[\s-]/g, '');
  return CUSTOMER_ID_REGEX.test(digits) ? digits : null;
}

async function ensureFreshAccessToken(
  sessionId: string,
  session: SessionEntry
): Promise<string> {
  if (Date.now() < session.accessTokenExpiresAt - 60_000) {
    return session.accessToken;
  }
  if (!session.refreshToken) {
    return session.accessToken;
  }

  const clientId = process.env['GOOGLE_ADS_CLIENT_ID'] || '';
  const clientSecret = process.env['GOOGLE_ADS_CLIENT_SECRET'] || '';
  const resp = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: session.refreshToken,
    }),
  });

  const data = (await resp.json()) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
  };
  if (!resp.ok || !data.access_token) {
    throw new Error(data.error || 'Sesi Google Ads kedaluwarsa, silakan hubungkan ulang.');
  }

  const expiresInMs = (data.expires_in ?? 3600) * 1000;
  saveSessionEntry(sessionId, {
    accessToken: data.access_token,
    refreshToken: session.refreshToken,
    accessTokenExpiresAt: Date.now() + expiresInMs,
  });
  return data.access_token;
}

async function callGoogleAdsApi(
  sessionId: string,
  session: SessionEntry,
  apiPath: string,
  options: {
    method?: 'GET' | 'POST';
    body?: unknown;
    loginCustomerId?: string | null;
  } = {}
): Promise<unknown> {
  const developerToken = process.env['GOOGLE_ADS_DEVELOPER_TOKEN'];
  if (!developerToken) {
    throw new Error(
      'GOOGLE_ADS_DEVELOPER_TOKEN belum dikonfigurasi pada Settings > Secrets.'
    );
  }

  const accessToken = await ensureFreshAccessToken(sessionId, session);
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    'developer-token': developerToken,
    'Content-Type': 'application/json',
  };
  if (options.loginCustomerId) {
    headers['login-customer-id'] = options.loginCustomerId;
  }

  const url = `${GOOGLE_ADS_API_BASE}${apiPath}`;
  const resp = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await resp.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = { raw: text };
  }

  if (!resp.ok) {
    const errObj = parsed as {
      error?: { message?: string; status?: string };
    };
    const msg =
      errObj?.error?.message ||
      `Google Ads API error (${resp.status})`;
    const error = new Error(msg) as Error & { statusCode?: number };
    error.statusCode = resp.status;
    throw error;
  }

  return parsed;
}

function requireAdsSession(req: Request, res: Response): {
  sessionId: string;
  session: SessionEntry;
} | null {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSessionEntry(sid);
  if (!sid || !session) {
    res.status(401).json({
      error: 'Sesi Google Ads belum terhubung. Silakan hubungkan akun Google Ads Anda.',
    });
    return null;
  }
  return { sessionId: sid, session };
}

// --- OAuth Endpoints ---
app.get('/api/google-ads/auth/status', (req, res) => {
  const missingEnv = getMissingSecrets();
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSessionEntry(sid);
  res.json({
    connected: Boolean(session),
    configured: missingEnv.length === 0,
    missingEnv,
  });
});

app.get('/api/google-ads/auth/url', (_req, res) => {
  const missingEnv = getMissingSecrets();
  const clientId = process.env['GOOGLE_ADS_CLIENT_ID'];
  if (!clientId || missingEnv.length > 0) {
    res.status(400).json({
      error: `Konfigurasi server belum lengkap: ${missingEnv.join(', ')}`,
      missingEnv,
    });
    return;
  }

  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getRedirectUri('/auth/callback'),
    response_type: 'code',
    scope: GOOGLE_ADS_SCOPE,
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
  });

  res.json({ url: `${GOOGLE_AUTHORIZE_URL}?${params.toString()}` });
});

app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error =
    typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code =
    typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state =
    typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code || !consumeOAuthState(state, stateNonce)) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, error || 'Invalid OAuth state'));
    return;
  }

  try {
    const tokenResp = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: process.env['GOOGLE_ADS_CLIENT_ID'] || '',
        client_secret: process.env['GOOGLE_ADS_CLIENT_SECRET'] || '',
        code,
        redirect_uri: getRedirectUri('/auth/callback'),
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error?: string;
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error || 'Token exchange failed');
    }

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveSessionEntry(sessionId, {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      accessTokenExpiresAt: Date.now() + (tokenData.expires_in ?? 3600) * 1000,
    });

    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('Google Ads OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'Penukaran token Google Ads gagal'));
  }
});

app.post('/api/google-ads/auth/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteSessionEntry(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

// --- Google Ads API Proxy Routes ---
app.get('/api/google-ads/customers', async (req, res) => {
  const authCtx = requireAdsSession(req, res);
  if (!authCtx) return;

  try {
    const data = (await callGoogleAdsApi(
      authCtx.sessionId,
      authCtx.session,
      '/customers:listAccessibleCustomers'
    )) as { resourceNames?: string[] };

    const customerIds = (data.resourceNames || []).map((r) =>
      r.replace('customers/', '')
    );
    res.json({ customerIds });
  } catch (err) {
    const e = err as Error & { statusCode?: number };
    res.status(e.statusCode === 401 ? 401 : 400).json({ error: e.message });
  }
});

app.post('/api/google-ads/sync', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const authCtx = requireAdsSession(req, res);
  if (!authCtx) return;

  const customerId = normalizeCustomerId(req.body?.customerId);
  if (!customerId) {
    res
      .status(400)
      .json({ error: 'Customer ID Google Ads harus berupa 10 digit angka.' });
    return;
  }

  const rawLoginId = req.body?.loginCustomerId;
  const loginCustomerId =
    rawLoginId && String(rawLoginId).trim().length > 0
      ? normalizeCustomerId(rawLoginId)
      : null;

  if (rawLoginId && String(rawLoginId).trim().length > 0 && !loginCustomerId) {
    res.status(400).json({
      error: 'Login Customer ID (MCC) harus berupa 10 digit angka.',
    });
    return;
  }

  try {
    const accountStream = (await callGoogleAdsApi(
      authCtx.sessionId,
      authCtx.session,
      `/customers/${customerId}/googleAds:searchStream`,
      {
        method: 'POST',
        loginCustomerId,
        body: {
          query:
            'SELECT customer.id, customer.descriptive_name, customer.currency_code FROM customer LIMIT 1',
        },
      }
    )) as Array<{
      results?: Array<{
        customer?: {
          id?: string;
          descriptiveName?: string;
          currencyCode?: string;
        };
      }>;
    }>;

    const firstCust = accountStream?.[0]?.results?.[0]?.customer;
    const accountName = firstCust?.descriptiveName || `Akun ${customerId}`;
    const currencyCode = firstCust?.currencyCode || 'USD';

    const campaignStream = (await callGoogleAdsApi(
      authCtx.sessionId,
      authCtx.session,
      `/customers/${customerId}/googleAds:searchStream`,
      {
        method: 'POST',
        loginCustomerId,
        body: {
          query: `SELECT
            campaign.id,
            campaign.name,
            campaign.status,
            campaign.bidding_strategy_type,
            campaign_budget.amount_micros,
            metrics.impressions,
            metrics.clicks,
            metrics.ctr,
            metrics.cost_micros,
            metrics.conversions
          FROM campaign
          WHERE segments.date DURING LAST_30_DAYS
            AND campaign.status != 'REMOVED'
          ORDER BY metrics.impressions DESC
          LIMIT 50`,
        },
      }
    )) as Array<{
      results?: Array<{
        campaign?: {
          id?: string;
          name?: string;
          status?: 'ENABLED' | 'PAUSED' | 'REMOVED';
          biddingStrategyType?: string;
        };
        campaignBudget?: { amountMicros?: string };
        metrics?: {
          impressions?: string;
          clicks?: string;
          ctr?: number;
          costMicros?: string;
          conversions?: number;
        };
      }>;
    }>;

    const keywordStream = (await callGoogleAdsApi(
      authCtx.sessionId,
      authCtx.session,
      `/customers/${customerId}/googleAds:searchStream`,
      {
        method: 'POST',
        loginCustomerId,
        body: {
          query: `SELECT
            ad_group_criterion.criterion_id,
            ad_group_criterion.keyword.text,
            ad_group_criterion.quality_info.quality_score
          FROM keyword_view
          WHERE segments.date DURING LAST_30_DAYS
            AND ad_group_criterion.status = 'ENABLED'
          LIMIT 100`,
        },
      }
    )) as Array<{
      results?: Array<{
        adGroupCriterion?: {
          keyword?: { text?: string };
          qualityInfo?: { qualityScore?: number };
        };
      }>;
    }>;

    const campaigns: Array<{
      googleCampaignId: string;
      name: string;
      status: 'ENABLED' | 'PAUSED' | 'REMOVED';
      biddingStrategy: string;
      dailyBudgetUsd: number;
      impressions: number;
      clicks: number;
      ctr: number;
      spendUsd: number;
      conversions: number;
    }> = [];

    for (const chunk of campaignStream || []) {
      for (const row of chunk.results || []) {
        const c = row.campaign;
        if (!c?.id || !c?.name) continue;
        const impressions = Number(row.metrics?.impressions || 0);
        const clicks = Number(row.metrics?.clicks || 0);
        const ctrPct = Number(((row.metrics?.ctr || 0) * 100).toFixed(2));
        const spendUsd = Number(
          (Number(row.metrics?.costMicros || 0) / 1_000_000).toFixed(2)
        );
        const dailyBudgetUsd = Number(
          (
            Number(row.campaignBudget?.amountMicros || 0) / 1_000_000
          ).toFixed(2)
        );
        const conversions = Number(
          Number(row.metrics?.conversions || 0).toFixed(2)
        );

        campaigns.push({
          googleCampaignId: String(c.id),
          name: c.name,
          status: c.status || 'PAUSED',
          biddingStrategy: c.biddingStrategyType || 'MAXIMIZE_CONVERSIONS',
          dailyBudgetUsd,
          impressions,
          clicks,
          ctr: ctrPct,
          spendUsd,
          conversions,
        });
      }
    }

    let lowQualityKeywords = 0;
    let singleWordKeywords = 0;
    for (const chunk of keywordStream || []) {
      for (const row of chunk.results || []) {
        const kwText = row.adGroupCriterion?.keyword?.text?.trim() || '';
        const qs = row.adGroupCriterion?.qualityInfo?.qualityScore;
        if (typeof qs === 'number' && qs > 0 && qs <= 2) {
          lowQualityKeywords += 1;
        }
        if (kwText && !kwText.includes(' ')) {
          singleWordKeywords += 1;
        }
      }
    }

    const totalImpressions = campaigns.reduce((s, c) => s + c.impressions, 0);
    const totalClicks = campaigns.reduce((s, c) => s + c.clicks, 0);
    const totalSpendUsd = Number(
      campaigns.reduce((s, c) => s + c.spendUsd, 0).toFixed(2)
    );
    const totalConversions = Number(
      campaigns.reduce((s, c) => s + c.conversions, 0).toFixed(2)
    );
    const averageCtr =
      totalImpressions > 0
        ? Number(((totalClicks / totalImpressions) * 100).toFixed(2))
        : 0;

    res.json({
      account: {
        customerId,
        loginCustomerId: loginCustomerId || '',
        accountName,
        currencyCode,
        monthlyGrantCapUsd: 10000,
        lastSyncedAt: new Date().toISOString(),
        totalImpressions,
        totalClicks,
        averageCtr,
        totalSpendUsd,
        totalConversions,
        lowQualityKeywords,
        singleWordKeywords,
      },
      campaigns,
    });
  } catch (err) {
    const e = err as Error & { statusCode?: number };
    res.status(e.statusCode === 401 ? 401 : 400).json({ error: e.message });
  }
});

app.post('/api/google-ads/campaigns/status', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const authCtx = requireAdsSession(req, res);
  if (!authCtx) return;

  const customerId = normalizeCustomerId(req.body?.customerId);
  const googleCampaignId =
    typeof req.body?.googleCampaignId === 'string' &&
    CAMPAIGN_ID_REGEX.test(req.body.googleCampaignId)
      ? req.body.googleCampaignId
      : null;
  const status = req.body?.status;
  const loginCustomerId =
    req.body?.loginCustomerId && String(req.body.loginCustomerId).trim().length > 0
      ? normalizeCustomerId(req.body.loginCustomerId)
      : null;

  if (!customerId || !googleCampaignId || (status !== 'ENABLED' && status !== 'PAUSED')) {
    res.status(400).json({ error: 'Parameter pembaruan kampanye tidak valid.' });
    return;
  }

  try {
    const result = await callGoogleAdsApi(
      authCtx.sessionId,
      authCtx.session,
      `/customers/${customerId}/campaigns:mutate`,
      {
        method: 'POST',
        loginCustomerId,
        body: {
          operations: [
            {
              updateMask: 'status',
              update: {
                resourceName: `customers/${customerId}/campaigns/${googleCampaignId}`,
                status,
              },
            },
          ],
        },
      }
    );
    res.json({ ok: true, result });
  } catch (err) {
    const e = err as Error & { statusCode?: number };
    res.status(e.statusCode === 401 ? 401 : 400).json({ error: e.message });
  }
});

app.post('/api/google-ads/campaigns/create', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const authCtx = requireAdsSession(req, res);
  if (!authCtx) return;

  const customerId = normalizeCustomerId(req.body?.customerId);
  const loginCustomerId =
    req.body?.loginCustomerId && String(req.body.loginCustomerId).trim().length > 0
      ? normalizeCustomerId(req.body.loginCustomerId)
      : null;
  const name =
    typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
  const dailyBudgetUsd = Number(req.body?.dailyBudgetUsd || 0);

  if (!customerId || name.length < 2 || !Number.isFinite(dailyBudgetUsd) || dailyBudgetUsd < 1 || dailyBudgetUsd > 329) {
    res.status(400).json({
      error:
        'Pastikan nama kampanye (min 2 karakter) dan anggaran harian ($1 - $329 sesuai batas Ad Grants) valid.',
    });
    return;
  }

  try {
    const budgetMicros = Math.round(dailyBudgetUsd * 1_000_000);
    const budgetResp = (await callGoogleAdsApi(
      authCtx.sessionId,
      authCtx.session,
      `/customers/${customerId}/campaignBudgets:mutate`,
      {
        method: 'POST',
        loginCustomerId,
        body: {
          operations: [
            {
              create: {
                name: `${name} Budget ${Date.now()}`,
                amountMicros: String(budgetMicros),
                deliveryMethod: 'STANDARD',
                explicitlyShared: false,
              },
            },
          ],
        },
      }
    )) as { results?: Array<{ resourceName?: string }> };

    const budgetResourceName = budgetResp.results?.[0]?.resourceName;
    if (!budgetResourceName) {
      throw new Error('Gagal membuat anggaran kampanye di Google Ads.');
    }

    const campResp = (await callGoogleAdsApi(
      authCtx.sessionId,
      authCtx.session,
      `/customers/${customerId}/campaigns:mutate`,
      {
        method: 'POST',
        loginCustomerId,
        body: {
          operations: [
            {
              create: {
                name,
                advertisingChannelType: 'SEARCH',
                status: 'PAUSED',
                campaignBudget: budgetResourceName,
                maximizeConversions: {},
                networkSettings: {
                  targetGoogleSearch: true,
                  targetSearchNetwork: false,
                  targetContentNetwork: false,
                  targetPartnerSearchNetwork: false,
                },
              },
            },
          ],
        },
      }
    )) as { results?: Array<{ resourceName?: string }> };

    const campResourceName = campResp.results?.[0]?.resourceName || '';
    const googleCampaignId = campResourceName.split('/').pop() || '';
    res.json({ ok: true, googleCampaignId, resourceName: campResourceName });
  } catch (err) {
    const e = err as Error & { statusCode?: number };
    res.status(e.statusCode === 401 ? 401 : 400).json({ error: e.message });
  }
});

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Fundraizer server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
