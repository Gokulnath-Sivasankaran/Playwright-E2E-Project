# Playwright TS Framework — Project Plan

**Goal:** Build a production-style Playwright TypeScript automation framework against a genuinely tricky site, covering regression testing, error handling, and network interception — exercising every core Playwright feature along the way.

---

## 1. Target Site Selection

Pick a site with real complexity, not a toy. Recommended: **https://practicesoftwaretesting.com** (Toolshop demo app).

Why it's a good "difficult site":
- Real REST API backend (you can intercept/mock it)
- Auth (login/register, JWT-based sessions)
- Dynamic product search/filter with debounced network calls
- Shopping cart with state persistence
- Multi-step checkout flow
- Client-side validation + server-side error responses
- Pagination, sorting, category trees (nested UI)

Alternative/supplementary sites for specific features:
- `https://the-internet.herokuapp.com` — iframes, shadow DOM, alerts, file upload/download, slow-loading elements, broken images (good for error-handling drills)
- `https://demoqa.com` — nested iframes, drag-drop, complex forms

---

## 2. Project Structure

```
playwright-ts-framework/
├── src/
│   ├── pages/              # Page Object Models
│   ├── fixtures/           # custom fixtures (auth, api, test data)
│   ├── utils/               # helpers (data gen, wait utils, logger)
│   ├── api/                  # API client wrappers (for hybrid API+UI tests)
│   └── mocks/               # route mock handlers (network interception)
├── tests/
│   ├── e2e/                  # UI regression suites
│   ├── api/                  # pure API tests
│   └── visual/               # screenshot comparison tests
├── playwright.config.ts
├── .github/workflows/ci.yml
├── Dockerfile
└── package.json
```

---

## 3. Build Phases

### Phase 1 — Foundation (Week 1)
- Init TS project, install `@playwright/test`, configure `playwright.config.ts`
- Set up **projects** for Chromium/Firefox/WebKit + mobile viewport
- Base fixture setup (custom `test` extending base with page objects injected)
- Environment config (`.env` for base URL, test users) via `dotenv`

### Phase 2 — Page Objects & Fixtures (Week 1–2)

Use **POM + Fixtures**, not flat POM. Page objects hold only locators + low-level actions (no assertions). Fixtures inject ready-to-use page objects and state into tests.

- POM for: Home, Product Listing, Product Detail, Cart, Login/Register, Checkout
- Use `getByRole`/`getByTestId` locators exclusively — no CSS/XPath unless unavoidable
- Web-first assertions everywhere (`toBeVisible`, `toHaveText`, `toHaveCount`) — assertions live in the *test*, not the page object

**Page object (locators + actions only):**
```ts
// src/pages/cart.page.ts
import { Page, Locator } from '@playwright/test';

export class CartPage {
  readonly page: Page;
  readonly itemRows: Locator;
  readonly checkoutBtn: Locator;

  constructor(page: Page) {
    this.page = page;
    this.itemRows = page.getByTestId('cart-item');
    this.checkoutBtn = page.getByRole('button', { name: 'Proceed to Checkout' });
  }

  async removeItem(name: string) {
    await this.page
      .getByTestId('cart-item')
      .filter({ hasText: name })
      .getByRole('button', { name: 'Remove' })
      .click();
  }

  async goToCheckout() {
    await this.checkoutBtn.click();
  }
}
```

**Custom fixtures (the "Actor" replacement):**
```ts
// src/fixtures/base.fixtures.ts
import { test as base } from '@playwright/test';
import { CartPage } from '../pages/cart.page';
import { LoginPage } from '../pages/login.page';
import { ProductPage } from '../pages/product.page';

type Fixtures = {
  cartPage: CartPage;
  loginPage: LoginPage;
  productPage: ProductPage;
  authenticatedPage: import('@playwright/test').Page; // pre-logged-in page
};

export const test = base.extend<Fixtures>({
  cartPage: async ({ page }, use) => use(new CartPage(page)),
  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  productPage: async ({ page }, use) => use(new ProductPage(page)),

  // storageState-based auth fixture — no re-login per test
  authenticatedPage: async ({ browser }, use) => {
    const context = await browser.newContext({ storageState: 'auth/user.json' });
    const page = await context.newPage();
    await use(page);
    await context.close();
  },
});

export { expect } from '@playwright/test';
```

**Test file (assertions live here, not in the page object):**
```ts
// tests/e2e/cart.spec.ts
import { test, expect } from '../../src/fixtures/base.fixtures';

test('removes an item from the cart @regression', async ({ authenticatedPage, cartPage }) => {
  await cartPage.removeItem('Hammer');
  await expect(cartPage.itemRows).toHaveCount(0);
});
```

This gives you most of what Screenplay's Actor/Task abstraction provides — reusable, composable, role-aware setup — with far less boilerplate, since fixtures handle the "who is doing this and what do they have access to" concern natively.

### Phase 3 — Regression Suite (Week 2)
Cover full user journeys as tagged, independently runnable specs:
- `@smoke` — login, add to cart, checkout happy path
- `@regression` — filters/sort combinations, pagination edge cases, cart quantity edits, coupon codes, form validation errors
- Data-driven tests via fixtures (parameterize product categories, payment methods)
- Use `storageState` to save authenticated session once, reuse across specs (skip re-login per test)

### Phase 4 — Network Interception & Mocking (Week 2–3)
This is the core differentiator — build real scenarios:
- **Mock API failures**: intercept `/api/products` and return 500 → assert UI shows proper error state
- **Simulate slow network**: delay a route response → assert loading skeleton/spinner appears
- **Stub cart/checkout API**: mock a successful order response to test the confirmation page without depending on backend state
- **Assert real network calls**: use `page.waitForResponse()` to verify search actually calls the API with correct query params (debounce testing)
- **Offline/error simulation**: abort a route entirely → assert app degrades gracefully
- Centralize reusable mocks in `src/mocks/` (e.g., `mockEmptyCart`, `mockServerError`, `mockSlowSearch`)

### Phase 5 — Error Handling (Week 3)
- Global error handling: custom fixture that captures console errors/page errors and fails the test if unexpected ones occur
- Retry logic: configure `retries` in CI config, but also write tests that intentionally hit flaky elements (herokuapp's "slow" pages) to prove waiting strategy holds without `waitForTimeout`
- Try/catch wrapping around risky actions (file upload, third-party iframes) with meaningful custom error messages
- Soft assertions (`expect.soft`) for multi-field form validation checks so one failure doesn't hide the rest
- Trace on failure only (`trace: 'retain-on-failure'`) + screenshot/video on failure

### Phase 6 — API Testing Layer (Week 3)
- Standalone API tests using `request` context against the same backend
- Hybrid tests: seed data via API (create a user/product) → verify via UI (faster, more stable than UI-only setup)

### Phase 7 — Visual Regression (Week 4)
- `toHaveScreenshot()` baseline for key pages (home, product detail, cart)
- Mask dynamic areas (prices if they fluctuate, timestamps)

### Phase 8 — CI/CD (Week 4)
- **Dockerfile** using official `mcr.microsoft.com/playwright:latest` base image
- **GitHub Actions workflow**:
  - Install deps, cache `node_modules` and browsers
  - Run suite sharded (`--shard=1/3`, etc.) across parallel jobs
  - Merge HTML reports from shards
  - Upload traces/videos as artifacts on failure
  - Separate jobs: `@smoke` on every PR, full `@regression` on merge to main / nightly schedule
- Slack/email notification on failure (optional stretch)

---

### Phase 9 — ETL Pipeline Validation (Stretch, Week 5)

Extends the framework beyond UI into data-pipeline validation — a distinctive combination for an SDET/Ops-Data-Testing background. Sketched against a CDC (Oracle → Postgres) → Step Functions → Glue → Athena stack, all batch-based.

**New structure:**
```
├── src/
│   ├── pipeline/
│   │   ├── stepFunctionClient.ts   # trigger + poll execution status
│   │   ├── athenaClient.ts         # run queries, fetch results
│   │   └── postgresClient.ts       # CDC target validation
├── tests/
│   └── pipeline/
│       ├── cdc-sync.spec.ts
│       ├── glue-transform.spec.ts
│       └── daily-report.spec.ts
```

**Trigger + poll a Step Functions execution:**
```ts
// src/pipeline/stepFunctionClient.ts
import { SFNClient, StartExecutionCommand, DescribeExecutionCommand } from '@aws-sdk/client-sfn';

const sfn = new SFNClient({ region: 'us-east-1' });

export async function runAndWait(stateMachineArn: string, input: object, timeoutMs = 120_000) {
  const { executionArn } = await sfn.send(
    new StartExecutionCommand({ stateMachineArn, input: JSON.stringify(input) })
  );

  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const { status, output } = await sfn.send(
      new DescribeExecutionCommand({ executionArn })
    );
    if (status === 'SUCCEEDED') return JSON.parse(output ?? '{}');
    if (status === 'FAILED' || status === 'TIMED_OUT') {
      throw new Error(`Pipeline execution ${status}`);
    }
    await new Promise((r) => setTimeout(r, 5000)); // poll every 5s
  }
  throw new Error('Pipeline execution timed out waiting for completion');
}
```

**Query Athena for transformed output:**
```ts
// src/pipeline/athenaClient.ts
import { AthenaClient, StartQueryExecutionCommand, GetQueryResultsCommand, GetQueryExecutionCommand } from '@aws-sdk/client-athena';

const athena = new AthenaClient({ region: 'us-east-1' });

export async function runAthenaQuery(query: string, outputLocation: string) {
  const { QueryExecutionId } = await athena.send(
    new StartQueryExecutionCommand({
      QueryString: query,
      ResultConfiguration: { OutputLocation: outputLocation },
    })
  );

  let state = 'RUNNING';
  while (state === 'RUNNING' || state === 'QUEUED') {
    const { QueryExecution } = await athena.send(
      new GetQueryExecutionCommand({ QueryExecutionId })
    );
    state = QueryExecution?.Status?.State ?? 'FAILED';
    if (state === 'FAILED') throw new Error('Athena query failed');
    await new Promise((r) => setTimeout(r, 2000));
  }

  const { ResultSet } = await athena.send(
    new GetQueryResultsCommand({ QueryExecutionId })
  );
  return ResultSet?.Rows ?? [];
}
```

**Test — end-to-end pipeline contract:**
```ts
// tests/pipeline/glue-transform.spec.ts
import { test, expect } from '@playwright/test';
import { runAndWait } from '../../src/pipeline/stepFunctionClient';
import { runAthenaQuery } from '../../src/pipeline/athenaClient';

test('glue transform produces correct row count and no null keys @pipeline', async () => {
  await runAndWait(process.env.STATE_MACHINE_ARN!, { runDate: '2026-08-12' });

  const rows = await runAthenaQuery(
    `SELECT COUNT(*) as cnt FROM transformed_orders WHERE order_id IS NULL`,
    's3://athena-query-results/'
  );

  expect(Number(rows[1].Data[0].VarCharValue)).toBe(0);
});
```

**What this covers:**
- CDC sync validation: row counts/checksums between Oracle source and Postgres target match post-sync
- Glue transform validation: schema conformance, null-key checks, referential integrity on Athena output
- Daily report file validation: trigger report generation, fetch the output file (S3/SFTP), assert structure/row counts/spot-check values against Athena
- All of this runs in the **same CI pipeline and reporter** as the UI suite — one framework, one report, covering UI + API + data

**Where this stays out of scope (use dedicated tools instead):**
- Full schema drift detection, statistical data profiling, anomaly detection — that's Great Expectations/dbt tests territory, not Playwright's job
- This phase is for pipeline *contract* validation (did the job run, did it produce the right shape/values), not deep data quality monitoring

---

## 4. Stretch Goals (once core is solid)
- Component testing (`@playwright/experimental-ct-react` if the app were React)
- Accessibility checks via `@axe-core/playwright`
- Custom HTML/Allure reporter integration
- Multi-environment config (dev/staging) via config profiles

---

## 5. Suggested Timeline
| Week | Focus |
|------|-------|
| 1 | Setup, POM, core flows |
| 2 | Regression suite, storageState, tagging |
| 3 | Network interception, error handling, API layer |
| 4 | Visual regression, CI/CD, polish + README |

Aim to have something demo-able (repo + green CI badge) by end of week 4 — that's a strong portfolio piece for interviews, directly showing the Playwright depth beyond what most Selenium-background candidates bring.
