# Graph Report - trivida-web  (2026-12-25)

## Corpus Check
- 11 files · ~3,824 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: .example 1, (none) 1)

## Summary
- 143 nodes · 197 edges · 8 communities (6 shown, 2 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- package.json
- sync.ts
- format.ts
- api.ts
- compilerOptions
- types.ts
- AGENTS.md
- theme.ts

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 16 edges
2. `BaseRecord` - 12 edges
3. `SyncService` - 8 edges
4. `scripts` - 6 edges
5. `authenticatedFetch()` - 4 edges
6. `loadQueue()` - 4 edges
7. `EntityName` - 4 edges
8. `next` - 3 edges
9. `ApiError` - 3 edges
10. `storage` - 3 edges

## Surprising Connections (you probably didn't know these)
- `AuthPayload` --references--> `AppUser`  [EXTRACTED]
  src/lib/api.ts → src/lib/types.ts
- `QueuedOp` --references--> `EntityName`  [EXTRACTED]
  src/lib/sync.ts → src/lib/types.ts

## Import Cycles
- None detected.

## Communities (8 total, 2 thin omitted)

### Community 0 - "package.json"
Cohesion: 0.09
Nodes (28): nextConfig, dependencies, lucide-react@^0.468.0, next@15.1.6, react@19.0.0, react-dom@19.0.0, devDependencies, @types/node@^22.10.2 (+20 more)

### Community 1 - "sync.ts"
Cohesion: 0.12
Nodes (19): buildPayload(), Collections, EMPTY_COLLECTIONS, FIELD_MAPPING, getLastSyncAt(), Listener, loadCollections(), loadQueue() (+11 more)

### Community 2 - "format.ts"
Cohesion: 0.09
Nodes (14): ACTIVITY_TYPES, CURRENCY, DEFAULT_MONTHLY_BUDGET, EXPENSE_CATEGORIES, PeriodMode, PERIODS, RECURRING_FREQUENCIES, REVENUE_CATEGORIES (+6 more)

### Community 3 - "api.ts"
Cohesion: 0.13
Nodes (16): API_BASE_URL, ApiEnvelope, ApiError, authApi, authenticatedFetch(), authenticatedJson(), AuthPayload, parse() (+8 more)

### Community 4 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 5 - "types.ts"
Cohesion: 0.24
Nodes (14): Activity, ActivityRecette, BaseRecord, BusinessProfile, Customer, Debt, DebtStatus, DebtType (+6 more)

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.08505747126436781 - nodes in this community are weakly interconnected._
- **Should `sync.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11904761904761904 - nodes in this community are weakly interconnected._
- **Should `format.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08615384615384615 - nodes in this community are weakly interconnected._
- **Should `api.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12857142857142856 - nodes in this community are weakly interconnected._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.10526315789473684 - nodes in this community are weakly interconnected._