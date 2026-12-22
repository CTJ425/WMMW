// In-browser stand-in for Supabase used by the e2e suite: every request to the mock project
// URL is answered from the deterministic data below, so the tests never touch a real database.
// The clock is fixed at 2026-12-18 21:40 Taipei (see `openApp`).
import type { Page } from '@playwright/test';

export const MOCK_URL = 'https://mock.supabase.co';
const U = '00000000-0000-0000-0000-000000000001';
const U2 = '00000000-0000-0000-0000-000000000002';

type Row = Record<string, string | number | null>;

const ledgers: Row[] = [
  { id: 'L1', name: '我的帳本', kind: 'personal', created_by: U, created_at: '2026-01-01T00:00:00Z' },
  { id: 'L2', name: '家庭共用', kind: 'shared', created_by: U, created_at: '2026-01-02T00:00:00Z' },
];
const members: Row[] = [
  { ledger_id: 'L1', user_id: U, role: 'owner' },
  { ledger_id: 'L2', user_id: U, role: 'owner' },
  { ledger_id: 'L2', user_id: U2, role: 'member' },
];
const profiles: Row[] = [
  { user_id: U, email: 'demo@example.com', display_name: '小明', created_at: '2026-01-01' },
  { user_id: U2, email: 'b@example.com', display_name: '小華', created_at: '2026-01-01' },
];

// id suffix, name, kind, colour, categories
const GROUPS: [string, string, string, string, string[]][] = [
  ['ga', '居住', 'expense', 'g1', ['房租', '水電']],
  ['gb', '餐飲', 'expense', 'g2', ['早餐', '午餐', '晚餐', '咖啡']],
  ['gc', '交通', 'expense', 'g3', ['捷運', '加油']],
  ['gd', '生活用品', 'expense', 'g4', ['日用品', '衣物']],
  ['ge', '娛樂', 'expense', 'g5', ['電影', '旅遊']],
  ['gf', '保險醫療', 'expense', 'g6', ['保險', '看診']],
  ['gi', '收入', 'income', 'income', ['薪資', '獎金', '其他收入']],
];

export interface MockDb {
  tables: Record<string, Row[]>;
  /** Writes the app sent, in order: [method, row or id]. */
  writes: [string, Row | string][];
}

export function createMockDb(): MockDb {
  const groups: Row[] = [];
  const cats: Row[] = [];
  for (const L of ['L1', 'L2'])
    GROUPS.forEach(([id, name, kind, color, cs], i) => {
      groups.push({ id: L + id, ledger_id: L, name, kind, color, sort_order: i, archived_at: null, created_at: '2026-01-01' });
      cs.forEach((c, j) =>
        cats.push({ id: `${L}${id}${j}`, ledger_id: L, group_id: L + id, name: c, sort_order: j, archived_at: null, created_at: '2026-01-01' }),
      );
    });

  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tx: Row[] = [];
  const add = (L: string, cat: string, amount: number, date: string, note: string | null = null, by = U) =>
    tx.push({
      id: `t${tx.length}`,
      ledger_id: L,
      category_id: L + cat,
      amount,
      occurred_on: date,
      note,
      created_by: by,
      recurring_rule_id: null,
      tag_id: null,
      created_at: `${date}T12:00:00Z`,
      updated_at: `${date}T12:00:00Z`,
    });
  const pad = (x: number) => String(x).padStart(2, '0');
  for (const L of ['L1', 'L2'])
    for (let m = 1; m <= 12; m++) {
      const last = m === 12 ? 18 : new Date(2026, m, 0).getDate();
      const d = (x: number) => `2026-${pad(m)}-${pad(Math.min(x, last))}`;
      add(L, 'gi0', 62000, d(5));
      add(L, 'ga0', 18000, d(1), '房租');
      for (let day = 1; day <= last; day++) {
        if (rnd() < 0.8) add(L, `gb${Math.floor(rnd() * 4)}`, 60 + Math.round(rnd() * 400), d(day), rnd() < 0.3 ? '和同事' : null, rnd() < 0.5 ? U : U2);
        if (rnd() < 0.35) add(L, 'gc0', 30 + Math.round(rnd() * 60), d(day));
      }
      add(L, 'gd0', 1800 + Math.round(rnd() * 3000), d(7));
      add(L, 'ge0', 900 + Math.round(rnd() * 3000), d(14));
      add(L, 'gf0', 3600, d(3));
    }

  // A trip on L1: the flight was paid in October, the rest during the trip.
  const tags: Row[] = [
    { id: 'tokyo', ledger_id: 'L1', name: '東京旅行', start_on: '2026-12-16', end_on: '2026-12-22', archived_at: null, created_at: '2026-10-01' },
    { id: 'reno', ledger_id: 'L1', name: '客廳與廚房裝潢工程', start_on: null, end_on: null, archived_at: null, created_at: '2026-09-01' },
  ];
  add('L1', 'ge1', 12000, '2026-10-05', '機票');
  tx[tx.length - 1].tag_id = 'tokyo';
  add('L1', 'gb2', 800, '2026-12-17', '壽司');
  tx[tx.length - 1].tag_id = 'tokyo';

  const budgets: Row[] = ['L1', 'L2'].flatMap((L) => [
    { id: `${L}b0`, ledger_id: L, group_id: null, category_id: null, amount: 62000, effective_from: '2026-01-01', created_at: '2026-01-01' },
    { id: `${L}b1`, ledger_id: L, group_id: `${L}gb`, category_id: null, amount: 9000, effective_from: '2026-01-01', created_at: '2026-01-01' },
  ]);

  return {
    tables: {
      ledgers,
      ledger_members: members,
      profiles,
      category_groups: groups,
      categories: cats,
      transactions: tx,
      budgets,
      tags,
      recurring_rules: [],
      allowed_emails: [],
    },
    writes: [],
  };
}

/** PostgREST-style filters the app uses: eq, gte, lte, lt, gt, is.null. */
function filter(rows: Row[], params: URLSearchParams): Row[] {
  let out = rows;
  for (const [k, v] of params) {
    if (['select', 'order', 'limit', 'offset'].includes(k)) continue;
    const [op, ...rest] = v.split('.');
    const val = rest.join('.');
    out = out.filter((r) => {
      const x = String(r[k]);
      if (op === 'eq') return x === val;
      if (op === 'gte') return x >= val;
      if (op === 'lte') return x <= val;
      if (op === 'lt') return x < val;
      if (op === 'gt') return x > val;
      if (op === 'is') return r[k] === null;
      return true;
    });
  }
  return out;
}

function rpc(db: MockDb, name: string, p: Record<string, string>): unknown {
  const { transactions: tx, categories, category_groups: groups } = db.tables;
  const cat = new Map(categories.map((c) => [c.id, c]));
  const grp = new Map(groups.map((g) => [g.id, g]));
  const inRange = tx.filter((t) => t.ledger_id === p.p_ledger_id && String(t.occurred_on) >= p.p_start && String(t.occurred_on) <= p.p_end);
  if (name === 'get_period_summary') {
    const m = new Map<string, Record<string, unknown>>();
    for (const t of inRange) {
      const c = cat.get(t.category_id)!;
      const g = grp.get(c.group_id)!;
      const e = m.get(String(c.id)) ?? { group_id: g.id, group_name: g.name, group_color: g.color, kind: g.kind, category_id: c.id, category_name: c.name, total_amount: 0, tx_count: 0 };
      e.total_amount = Number(e.total_amount) + Number(t.amount);
      e.tx_count = Number(e.tx_count) + 1;
      m.set(String(c.id), e);
    }
    return [...m.values()];
  }
  if (name === 'get_period_series') {
    const m = new Map<string, { bucket_date: string; expense_total: number; income_total: number }>();
    for (const t of inRange) {
      const day = String(t.occurred_on);
      const k = p.p_bucket === 'month' ? `${day.slice(0, 7)}-01` : day;
      const e = m.get(k) ?? { bucket_date: k, expense_total: 0, income_total: 0 };
      if (grp.get(cat.get(t.category_id)!.group_id)!.kind === 'income') e.income_total += Number(t.amount);
      else e.expense_total += Number(t.amount);
      m.set(k, e);
    }
    return [...m.values()].sort((a, b) => a.bucket_date.localeCompare(b.bucket_date));
  }
  if (name === 'get_tag_summary') {
    const rows = tx.filter(
      (t) => t.tag_id && t.ledger_id === p.p_ledger_id && (!p.p_start || String(t.occurred_on) >= p.p_start) && (!p.p_end || String(t.occurred_on) <= p.p_end),
    );
    return db.tables.tags
      .map((g) => {
        const own = rows.filter((t) => t.tag_id === g.id);
        const sum = (kind: string) =>
          own.filter((t) => grp.get(cat.get(t.category_id)!.group_id)!.kind === kind).reduce((s, t) => s + Number(t.amount), 0);
        return { tag_id: g.id, tag_name: g.name, expense_total: sum('expense'), income_total: sum('income'), tx_count: own.length };
      })
      .filter((g) => g.tx_count > 0);
  }
  if (name === 'is_admin') return true;
  return null;
}

const session = {
  access_token: 'e2e',
  refresh_token: 'e2e',
  token_type: 'bearer',
  expires_in: 360000,
  expires_at: 4102444800,
  user: {
    id: U,
    aud: 'authenticated',
    role: 'authenticated',
    email: 'demo@example.com',
    app_metadata: { provider: 'google' },
    user_metadata: { full_name: '小明' },
    created_at: '2026-01-01T00:00:00Z',
  },
};

/** Routes Supabase to the mock, signs in, fixes the clock and collects page errors. */
export async function openApp(page: Page, opts: { theme?: 'light' | 'dark'; init?: string } = {}) {
  const db = createMockDb();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  await page.route(/mock\.supabase\.co/, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const method = req.method();
    let body: unknown = [];
    if (url.pathname.startsWith('/auth/v1/user')) body = session.user;
    else if (url.pathname.startsWith('/rest/v1/rpc/')) body = rpc(db, url.pathname.split('/').pop()!, JSON.parse(req.postData() || '{}'));
    else if (url.pathname.startsWith('/rest/v1/')) {
      const table = url.pathname.split('/')[3];
      const rows = db.tables[table] ?? [];
      if (method === 'GET') {
        body = filter(rows, url.searchParams);
        if (table === 'transactions')
          body = [...(body as Row[])].sort(
            (a, b) => String(b.occurred_on).localeCompare(String(a.occurred_on)) || String(b.created_at).localeCompare(String(a.created_at)),
          );
      } else if (method === 'POST') {
        const sent = JSON.parse(req.postData() || '{}');
        const row: Row = { id: `new${db.writes.length}`, recurring_rule_id: null, tag_id: null, archived_at: null, created_at: '2026-12-18T13:40:00Z', updated_at: '2026-12-18T13:40:00Z', ...(Array.isArray(sent) ? sent[0] : sent) };
        rows.push(row);
        db.writes.push(['POST', row]);
        body = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object') ? row : [row];
      } else if (method === 'DELETE') {
        const id = (url.searchParams.get('id') ?? '').replace('eq.', '');
        const i = rows.findIndex((r) => r.id === id);
        if (i >= 0) rows.splice(i, 1);
        db.writes.push(['DELETE', id]);
      } else if (method === 'PATCH') {
        db.writes.push(['PATCH', (url.searchParams.get('id') ?? '').replace('eq.', '')]);
      }
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  await page.clock.setFixedTime(new Date('2026-12-18T21:40:00+08:00'));
  await page.addInitScript(
    ([s, theme]) => {
      localStorage.setItem('sb-mock-auth-token', JSON.stringify(s));
      localStorage.setItem('color-scheme', theme);
      localStorage.setItem('active-ledger-id', 'L1');
    },
    [session, opts.theme ?? 'light'] as const,
  );
  if (opts.init) await page.addInitScript(opts.init);
  return { db, errors };
}
