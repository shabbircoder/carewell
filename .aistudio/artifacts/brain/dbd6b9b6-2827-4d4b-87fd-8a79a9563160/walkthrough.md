# Security Summary

**Reviewed Files**: 14
**Issues Resolved**: 2

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Spreadsheet Formula Injection | `src/components/SalesReportPage.tsx` | 50 | Customer names or notes starting with formula characters (`=`, `+`, `-`, `@`) were exported verbatim to `.csv`. | Medium | Fixed | Prefixed leading formula triggers with a single quote inside `escapeCsvCell` and escaped carriage returns. |
| Unbounded Numeric Validation | `server.ts` | 628 | `Number.isNaN` allowed `Infinity` or extreme numbers on stock/price endpoints, which serialize to `null` in JSON storage. | Medium | Fixed | Switched validation to `Number.isFinite` with strict numeric bounds (`0` to `1,000,000`) and added `Cache-Control: no-store` plus `0o600` DB file permissions. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Password Hashing | `server.ts` | Uses per-user 16-byte random salts with `crypto.scryptSync` and constant-time `crypto.timingSafeEqual` verification. |
| Session Tokens & Memory | `server.ts`, `src/hooks/usePharmacyStore.ts` | Server signs tokens with HMAC-SHA256 using `process.env.SESSION_SECRET` (or ephemeral 32-byte fallback), revokes on logout, and stores bearer tokens strictly in React memory rather than `localStorage` or `sessionStorage`. |
| Access Control & Tenant Isolation | `server.ts` | Every `/api/owner/*` route runs `requireAuth` and scopes reads/writes strictly to `req.authStoreId`. |
| Brute-Force Protection | `server.ts` | Rate-limits `/api/auth/signup` and `/api/auth/login` attempts with automatic map pruning. |
| Safe Rendering & Dependency Health | `src/components/*`, `package.json` | React JSX escapes all user text safely without `dangerouslySetInnerHTML`, and `bun audit` verified 261 dependencies with 0 vulnerabilities. |

## PoC Verification

### 1. CSV Formula Injection Mitigation

#### Summary
| Field | Value |
|---|---|
| Issue Type | Spreadsheet Formula Injection in Excel Export |
| Impact | Medium |
| Affected File | `src/components/SalesReportPage.tsx:50` |
| Test Scenario | Customer name set to `=HYPERLINK("https://example.com","Click")` and exported via CSV report |

#### How It Was Fixed
Updated `escapeCsvCell` to detect any leading `=`, `+`, `-`, `@`, tab, or carriage return character and prefix it with `'`, neutralizing spreadsheet formula evaluation while keeping visible text intact.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Sale row enters `handleExportExcelCsv` at `SalesReportPage.tsx:369` | Cell values passed to `escapeCsvCell` |
| 2 | `escapeCsvCell` matches `/^[=+\-@\t\r]/` at `SalesReportPage.tsx:52` | Value becomes `'=HYPERLINK(...)` |
| 3 | Excel opens exported `.csv` | **Handled Safely** (rendered as literal text, not executed) |

#### Conclusion
**Fix Verified** - Untrusted strings in counter sale notes or customer names cannot trigger formula execution when opened in Excel.

### 2. Finite Numeric Validation on Stock & Price Endpoints

#### Summary
| Field | Value |
|---|---|
| Issue Type | Non-finite Numeric Input (`Infinity`) on Inventory Mutations |
| Impact | Medium |
| Affected File | `server.ts:711` |
| Test Scenario | `PATCH /api/owner/medicines/:id/stock` with `{ "stock": 1e309 }` (parsed as `Infinity`) |

#### How It Was Fixed
Replaced `Number.isNaN` checks with `Number.isFinite` and bounded ranges (`0..1,000,000` for stock/price, `1..100,000` for sale quantity).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Authenticated request hits `PATCH /api/owner/medicines/:id/stock` at `server.ts:699` | Enters numeric stock branch |
| 2 | `Number.isFinite(req.body.stock)` evaluates `false` at `server.ts:713` | Falls through to `400` response |
| 3 | HTTP `400` returned without mutating DB | **Handled Safely** |

#### Conclusion
**Fix Verified** - Non-finite or out-of-range numeric payloads are rejected before reaching persistent storage.
