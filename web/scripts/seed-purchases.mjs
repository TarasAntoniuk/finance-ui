// Fills the purchases module with demo data through the public API.
// Dry run by default: reads and prints the plan. Writes only with --apply.
// Everything created carries a DEMO- code or number, so a re-run skips what exists.
// Each supplier gets a supply contract, which every invoice and payment references.
//
//   TOKEN=<accessToken> node scripts/seed-purchases.mjs [--apply]
//
// TOKEN is localStorage.accessToken of a USER or ADMIN with an organization (valid 15 minutes).
// API defaults to production; set API=http://localhost:8080 for a local backend.

const API = process.env.API ?? 'https://api.tarasantoniuk.com';
const TOKEN = process.env.TOKEN;
const APPLY = process.argv.includes('--apply');

if (!TOKEN) {
  console.error('Set TOKEN to an access token (localStorage.accessToken in the browser).');
  process.exit(1);
}

const TODAY = new Date();
TODAY.setHours(0, 0, 0, 0);

const SUPPLIERS = [
  {
    code: 'DEMO-SUP-CLOUD',
    name: 'Nimbus Cloud Services',
    taxNumber: 'DE811000001',
    email: 'billing@nimbus.example',
  },
  {
    code: 'DEMO-SUP-OFFICE',
    name: 'Brightdesk Office Supply',
    taxNumber: 'DE811000002',
    email: 'accounts@brightdesk.example',
  },
  {
    code: 'DEMO-SUP-CONSULT',
    name: 'Keystone Consulting',
    taxNumber: 'DE811000003',
    email: 'finance@keystone.example',
  },
];

const ITEMS = [
  {
    code: 'DEMO-CLOUD-VM',
    name: 'Cloud virtual machine, monthly',
    type: 'SERVICE',
    unitCode: 'MON',
    vatCategory: 'S',
    vatRate: 20,
  },
  {
    code: 'DEMO-CLOUD-STORAGE',
    name: 'Object storage, per TB month',
    type: 'SERVICE',
    unitCode: 'MON',
    vatCategory: 'S',
    vatRate: 20,
  },
  {
    code: 'DEMO-SUPPORT-H',
    name: 'Technical support, hourly',
    type: 'SERVICE',
    unitCode: 'HUR',
    vatCategory: 'S',
    vatRate: 20,
  },
  {
    code: 'DEMO-PAPER-A4',
    name: 'Paper A4, box of 5 reams',
    type: 'GOODS',
    unitCode: 'H87',
    vatCategory: 'S',
    vatRate: 20,
  },
  {
    code: 'DEMO-CHAIR',
    name: 'Office chair',
    type: 'GOODS',
    unitCode: 'H87',
    vatCategory: 'S',
    vatRate: 20,
  },
  {
    code: 'DEMO-BOOKS',
    name: 'Technical books',
    type: 'GOODS',
    unitCode: 'H87',
    vatCategory: 'S',
    vatRate: 7,
  },
  {
    code: 'DEMO-CONSULT-SENIOR',
    name: 'Senior consultant, daily',
    type: 'SERVICE',
    unitCode: 'DAY',
    vatCategory: 'S',
    vatRate: 20,
  },
  {
    code: 'DEMO-TRAINING',
    name: 'Training workshop (exempt)',
    type: 'SERVICE',
    unitCode: 'E48',
    vatCategory: 'E',
    vatRate: 0,
  },
];

// daysAgo: issue date; dueIn: days after issue; post: false keeps the invoice a draft.
const INVOICES = [
  {
    number: 'DEMO-INV-001',
    supplier: 'DEMO-SUP-CLOUD',
    daysAgo: 62,
    dueIn: 30,
    post: true,
    lines: [
      ['DEMO-CLOUD-VM', 4, 180],
      ['DEMO-CLOUD-STORAGE', 2, 45],
    ],
  },
  {
    number: 'DEMO-INV-002',
    supplier: 'DEMO-SUP-CLOUD',
    daysAgo: 31,
    dueIn: 30,
    post: true,
    lines: [
      ['DEMO-CLOUD-VM', 4, 180],
      ['DEMO-SUPPORT-H', 3, 85],
    ],
  },
  {
    number: 'DEMO-INV-003',
    supplier: 'DEMO-SUP-CLOUD',
    daysAgo: 2,
    dueIn: 30,
    post: false,
    lines: [['DEMO-CLOUD-VM', 5, 180]],
  },
  {
    number: 'DEMO-INV-004',
    supplier: 'DEMO-SUP-OFFICE',
    daysAgo: 45,
    dueIn: 14,
    post: true,
    lines: [
      ['DEMO-PAPER-A4', 6, 24.9],
      ['DEMO-CHAIR', 2, 219],
      ['DEMO-BOOKS', 3, 39.5],
    ],
  },
  {
    number: 'DEMO-INV-005',
    supplier: 'DEMO-SUP-OFFICE',
    daysAgo: 12,
    dueIn: 14,
    post: true,
    lines: [['DEMO-PAPER-A4', 4, 24.9]],
  },
  {
    number: 'DEMO-INV-006',
    supplier: 'DEMO-SUP-CONSULT',
    daysAgo: 40,
    dueIn: 21,
    post: true,
    lines: [
      ['DEMO-CONSULT-SENIOR', 5, 640],
      ['DEMO-TRAINING', 1, 900],
    ],
  },
  {
    number: 'DEMO-INV-007',
    supplier: 'DEMO-SUP-CONSULT',
    daysAgo: 9,
    dueIn: 30,
    post: true,
    lines: [['DEMO-CONSULT-SENIOR', 3, 640]],
  },
];

// Settles INV-001 in full, INV-004 partly; the consulting payment has no allocation, so the
// server settles the oldest invoice first and keeps the rest as a prepayment.
const PAYMENTS = [
  {
    number: 'DEMO-PAY-001',
    supplier: 'DEMO-SUP-CLOUD',
    daysAgo: 28,
    allocate: [['DEMO-INV-001', 'full']],
  },
  {
    number: 'DEMO-PAY-002',
    supplier: 'DEMO-SUP-OFFICE',
    daysAgo: 20,
    amount: 300,
    allocate: [['DEMO-INV-004', 300]],
  },
  { number: 'DEMO-PAY-003', supplier: 'DEMO-SUP-CONSULT', daysAgo: 5, extra: 500, allocate: [] },
];

const log = (...args) => console.log(...args);

async function call(method, path, body) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  const data = text ? safeJson(text) : null;
  if (!response.ok) {
    const error = new Error(
      `${method} ${path} → ${response.status}: ${data?.message ?? text.slice(0, 200)}`,
    );
    error.status = response.status;
    throw error;
  }
  return data;
}

function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

const get = (path) => call('GET', path);
const write = (method, path, body) => (APPLY ? call(method, path, body) : Promise.resolve(null));

function isoDate(daysAgo, offset = 0) {
  const date = new Date(TODAY);
  date.setDate(date.getDate() - daysAgo + offset);
  const pad = (part) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function tokenClaims() {
  try {
    return JSON.parse(Buffer.from(TOKEN.split('.')[1], 'base64url').toString());
  } catch {
    throw new Error('TOKEN is not an access token; copy localStorage.accessToken.');
  }
}

function grossOf(lines) {
  return (
    lines.reduce((sum, [code, quantity, price]) => {
      const item = ITEMS.find((candidate) => candidate.code === code);
      const net = Math.round(quantity * price * 100);
      return sum + net + Math.round((net * item.vatRate) / 100);
    }, 0) / 100
  );
}

async function main() {
  const claims = tokenClaims();
  log(`Mode: ${APPLY ? 'APPLY (writes to the API)' : 'dry run (reads only)'}; API ${API}`);
  log(`Signed in as ${claims.sub ?? claims.email} role=${claims.role} org=${claims.orgId}`);
  if (claims.exp * 1000 < Date.now()) {
    throw new Error('The token has expired; copy a fresh one.');
  }

  const organizationId = claims.orgId;
  if (!organizationId) {
    throw new Error('The token carries no organization; assign one to the user first.');
  }

  const balances = await get(
    `/api/v1/banking/reports/account-balances?asOfDate=${isoDate(0)}&organizationId=${organizationId}`,
  );
  const accounts = (balances.accounts ?? []).filter(
    (account) => account.accountStatus !== 'CLOSED',
  );
  log('\nOrganization bank accounts:');
  accounts.forEach((account) =>
    log(
      `  #${account.accountId} ${account.accountNumber} ${account.balance} ${account.currencyCode}`,
    ),
  );
  const account = [...accounts].sort((a, b) => b.balance - a.balance)[0];
  if (!account) {
    throw new Error('No open bank account for this organization.');
  }
  const currencies = await get('/api/currencies');
  const currency = currencies.find((candidate) => candidate.code === account.currencyCode);
  log(`Paying from #${account.accountId} (${account.balance} ${account.currencyCode})`);

  const supplierIds = await ensureSuppliers();
  const contractIds = await ensureContracts(organizationId, supplierIds);
  const itemIds = await ensureItems();
  const invoices = await ensureInvoices(
    organizationId,
    currency,
    supplierIds,
    contractIds,
    itemIds,
  );
  await ensurePayments(organizationId, account, currency, supplierIds, contractIds, invoices);

  log(`\nDone${APPLY ? '' : ' (dry run: nothing was written; re-run with --apply)'}.`);
}

async function ensureSuppliers() {
  const existing = (await get('/api/counterparties?page=0&size=500')).content ?? [];
  const ids = {};
  log('\nSuppliers:');
  for (const supplier of SUPPLIERS) {
    const found = existing.find((candidate) => candidate.code === supplier.code);
    if (found) {
      ids[supplier.code] = found.id;
      log(`  exists  ${supplier.code} #${found.id}`);
      continue;
    }
    const created = await write('POST', '/api/counterparties', {
      ...supplier,
      type: 'SUPPLIER',
      isActive: true,
    });
    ids[supplier.code] = created?.id;
    log(`  create  ${supplier.code} ${supplier.name}${created ? ` #${created.id}` : ''}`);
  }
  return ids;
}

// Settlements are kept per contract: every invoice and supplier payment names one.
// Reuses any active supplier contract (the backend migration created `MAIN` for older data).
async function ensureContracts(organizationId, supplierIds) {
  const ids = {};
  log('\nSupplier contracts:');
  for (const supplier of SUPPLIERS) {
    const supplierId = supplierIds[supplier.code];
    const existing = supplierId
      ? (
          (
            await get(
              `/api/contracts?counterpartyId=${supplierId}&type=SUPPLIER&activeOnly=true&size=50`,
            )
          ).content ?? []
        ).find((contract) => contract.organizationId === organizationId)
      : undefined;
    if (existing) {
      ids[supplier.code] = existing.id;
      log(`  exists  ${supplier.code} contract ${existing.number} #${existing.id}`);
      continue;
    }
    const request = {
      organizationId,
      counterpartyId: supplierId,
      type: 'SUPPLIER',
      number: 'DEMO-2026/1',
      contractDate: isoDate(120),
      description: 'Demo supply contract',
    };
    const created = await write('POST', '/api/contracts', request);
    ids[supplier.code] = created?.id;
    log(`  create  ${supplier.code} contract ${request.number}${created ? ` #${created.id}` : ''}`);
  }
  return ids;
}

async function ensureItems() {
  const ids = {};
  log('\nItems:');
  for (const item of ITEMS) {
    const found = (
      (await get(`/api/items?q=${encodeURIComponent(item.code)}&size=50`)).content ?? []
    ).find((candidate) => candidate.code === item.code);
    if (found) {
      ids[item.code] = found.id;
      log(`  exists  ${item.code} #${found.id}`);
      continue;
    }
    const created = await write('POST', '/api/items', item);
    ids[item.code] = created?.id;
    log(`  create  ${item.code} ${item.name}${created ? ` #${created.id}` : ''}`);
  }
  return ids;
}

async function ensureInvoices(organizationId, currency, supplierIds, contractIds, itemIds) {
  const result = {};
  log('\nPurchase invoices:');
  for (const invoice of INVOICES) {
    const supplierId = supplierIds[invoice.supplier];
    const existing = supplierId
      ? (
          (await get(`/api/purchase-invoices?supplierId=${supplierId}&size=500`)).content ?? []
        ).find((candidate) => candidate.supplierInvoiceNumber === invoice.number)
      : undefined;
    const gross = grossOf(invoice.lines);
    if (existing) {
      result[invoice.number] = {
        id: existing.id,
        gross: existing.totalGross,
        status: existing.status,
      };
      log(`  exists  ${invoice.number} #${existing.id} ${existing.status} ${existing.totalGross}`);
      continue;
    }
    const request = {
      organizationId,
      supplierId,
      contractId: contractIds[invoice.supplier],
      supplierInvoiceNumber: invoice.number,
      issueDate: isoDate(invoice.daysAgo),
      dueDate: isoDate(invoice.daysAgo, invoice.dueIn),
      currencyId: currency.id,
      lines: invoice.lines.map(([code, quantity, unitPriceNet]) => ({
        itemId: itemIds[code],
        quantity,
        unitPriceNet,
      })),
    };
    const created = await write('POST', '/api/purchase-invoices', request);
    let status = 'DRAFT';
    if (created && invoice.post) {
      await call('POST', `/api/purchase-invoices/${created.id}/post`);
      status = 'POSTED';
    }
    result[invoice.number] = { id: created?.id, gross: created?.totalGross ?? gross, status };
    log(
      `  create  ${invoice.number} ${invoice.supplier} issued ${request.issueDate} due ${request.dueDate}` +
        ` ≈${gross} ${currency.code}${invoice.post ? ' → post' : ' (draft)'}${created ? ` #${created.id}` : ''}`,
    );
  }
  return result;
}

async function ensurePayments(
  organizationId,
  account,
  currency,
  supplierIds,
  contractIds,
  invoices,
) {
  log('\nSupplier payments:');
  for (const payment of PAYMENTS) {
    const counterpartyId = supplierIds[payment.supplier];
    const existing = counterpartyId
      ? (
          (await get(`/api/v1/bank-payments/counterparty/${counterpartyId}?size=200`)).content ?? []
        ).find((candidate) => candidate.outgoingDocumentNumber === payment.number)
      : undefined;
    if (existing) {
      log(`  exists  ${payment.number} #${existing.id} ${existing.status} ${existing.amount}`);
      continue;
    }
    const allocations = payment.allocate.map(([number, amount]) => ({
      purchaseInvoiceId: invoices[number]?.id,
      amount: amount === 'full' ? invoices[number]?.gross : amount,
    }));
    const supplierGross = Object.entries(invoices)
      .filter(
        ([number]) =>
          INVOICES.find((invoice) => invoice.number === number)?.supplier === payment.supplier,
      )
      .filter(([, invoice]) => invoice.status === 'POSTED')
      .reduce((sum, [, invoice]) => sum + invoice.gross, 0);
    const amount =
      payment.amount ??
      (payment.extra !== undefined
        ? round(supplierGross + payment.extra)
        : round(allocations.reduce((sum, allocation) => sum + allocation.amount, 0)));
    const request = {
      organizationId,
      accountId: account.accountId,
      counterpartyId,
      contractId: contractIds[payment.supplier],
      currencyId: currency.id,
      paymentType: 'SUPPLIER_PAYMENT',
      transactionDateTime: `${isoDate(payment.daysAgo)}T10:00:00`,
      amount,
      outgoingDocumentNumber: payment.number,
      paymentPurpose: `Payment to ${SUPPLIERS.find((supplier) => supplier.code === payment.supplier).name}`,
      allocations: allocations.length > 0 ? allocations : undefined,
    };
    log(
      `  create  ${payment.number} ${payment.supplier} ${request.transactionDateTime} ${amount} ${currency.code}` +
        (allocations.length
          ? ` allocations ${JSON.stringify(payment.allocate)}`
          : ' (no allocation: oldest first, rest prepaid)'),
    );
    const created = await write('POST', '/api/v1/bank-payments', request);
    if (!created) {
      continue;
    }
    try {
      await call('POST', `/api/v1/bank-payments/${created.id}/post`);
      log(`          posted #${created.id}`);
    } catch (error) {
      log(`          left as draft #${created.id}: ${error.message}`);
    }
  }
}

function round(amount) {
  return Math.round(amount * 100) / 100;
}

main().catch((error) => {
  console.error(`\nStopped: ${error.message}`);
  process.exit(1);
});
