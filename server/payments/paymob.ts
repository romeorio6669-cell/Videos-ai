import crypto from 'crypto';

export interface PaymobConfigStatus {
  configured: boolean;
  missingVars: string[];
}

export function getPaymobConfigStatus(): PaymobConfigStatus {
  const required = [
    'PAYMOB_API_KEY',
    'PAYMOB_INTEGRATION_ID',
    'PAYMOB_IFRAME_ID',
    'PAYMOB_HMAC_SECRET',
  ] as const;

  const missingVars = required.filter((name) => !(process.env[name] || '').trim());
  return {
    configured: missingVars.length === 0,
    missingVars: [...missingVars],
  };
}

export async function createPaymobCheckoutSession(params: {
  userId: string;
  userEmail: string;
  userName: string;
  planId: string;
  amountEgp: number;
  orderReference: string;
}): Promise<{ iframeUrl: string; paymobOrderId: number }> {
  const status = getPaymobConfigStatus();
  if (!status.configured) {
    const err = new Error(
      `Paymob payment gateway is not configured yet. Missing: ${status.missingVars.join(', ')}`
    ) as Error & { code?: string; missingVars?: string[] };
    err.code = 'PAYMENT_NOT_CONFIGURED';
    err.missingVars = status.missingVars;
    throw err;
  }

  const apiKey = process.env.PAYMOB_API_KEY!.trim();
  const integrationId = Number(process.env.PAYMOB_INTEGRATION_ID!.trim());
  const iframeId = process.env.PAYMOB_IFRAME_ID!.trim();

  // Step 1: Authenticate with Paymob
  const authRes = await fetch('https://accept.paymob.com/api/auth/tokens', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ api_key: apiKey }),
  });
  if (!authRes.ok) {
    throw new Error('Failed to authenticate with Paymob gateway.');
  }
  const authJson = (await authRes.json()) as { token?: string };
  if (!authJson.token) {
    throw new Error('Paymob auth response missing token.');
  }

  const amountCents = Math.round(params.amountEgp * 100);

  // Step 2: Register Order
  const orderRes = await fetch('https://accept.paymob.com/api/ecommerce/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      auth_token: authJson.token,
      delivery_needed: false,
      amount_cents: amountCents,
      currency: 'EGP',
      merchant_order_id: params.orderReference,
      items: [
        {
          name: `Videos AI - ${params.planId.toUpperCase()} Plan`,
          amount_cents: amountCents,
          description: `Monthly subscription for ${params.userId}`,
          quantity: 1,
        },
      ],
    }),
  });
  if (!orderRes.ok) {
    throw new Error('Failed to register Paymob order.');
  }
  const orderJson = (await orderRes.json()) as { id?: number };
  if (!orderJson.id) {
    throw new Error('Paymob order registration did not return an ID.');
  }

  // Step 3: Payment Key Request
  const [firstName, ...rest] = params.userName.trim().split(/\s+/);
  const lastName = rest.join(' ') || 'User';

  const keyRes = await fetch('https://accept.paymob.com/api/acceptance/payment_keys', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      auth_token: authJson.token,
      amount_cents: amountCents,
      expiration: 3600,
      order_id: orderJson.id,
      billing_data: {
        apartment: 'NA',
        email: params.userEmail,
        floor: 'NA',
        first_name: firstName || 'VideosAI',
        street: 'NA',
        building: 'NA',
        phone_number: '+201000000000',
        shipping_method: 'NA',
        postal_code: 'NA',
        city: 'Cairo',
        country: 'EG',
        last_name: lastName,
        state: 'Cairo',
      },
      currency: 'EGP',
      integration_id: integrationId,
    }),
  });

  if (!keyRes.ok) {
    throw new Error('Failed to generate Paymob payment key.');
  }

  const keyJson = (await keyRes.json()) as { token?: string };
  if (!keyJson.token) {
    throw new Error('Paymob payment key response missing token.');
  }

  return {
    paymobOrderId: orderJson.id,
    iframeUrl: `https://accept.paymob.com/api/acceptance/iframes/${encodeURIComponent(iframeId)}?payment_token=${encodeURIComponent(keyJson.token)}`,
  };
}

export function verifyPaymobHmac(obj: Record<string, unknown>, receivedHmac: string): boolean {
  const secret = (process.env.PAYMOB_HMAC_SECRET || '').trim();
  if (!secret || !receivedHmac) return false;

  const order = (obj.order as Record<string, unknown> | undefined) || {};
  const sourceData = (obj.source_data as Record<string, unknown> | undefined) || {};

  const concatenated = [
    obj.amount_cents,
    obj.created_at,
    obj.currency,
    obj.error_occured,
    obj.has_parent_transaction,
    obj.id,
    obj.integration_id,
    obj.is_3d_secure,
    obj.is_auth,
    obj.is_capture,
    obj.is_refunded,
    obj.is_standalone_payment,
    obj.is_voided,
    order.id,
    obj.owner,
    obj.pending,
    sourceData.pan,
    sourceData.sub_type,
    sourceData.type,
    obj.success,
  ]
    .map((v) => (v === undefined || v === null ? '' : String(v)))
    .join('');

  const expected = crypto.createHmac('sha512', secret).update(concatenated).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(receivedHmac.toLowerCase(), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}
