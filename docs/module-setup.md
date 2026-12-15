# Module setup: forRoot and forFeature

An app has one router: one API client, one `TonRouterService`, one block listener (cron job) and one registry. The
module API keeps it one, however many modules use it.

## Who calls what

- `TonRouterModule.forRoot(options)` or `forRootAsync({ imports, inject, useFactory })`: once, in the app's root
  module. It takes `ITonRouterModuleOptions` (README, "Configuration") and starts the router.
- `TonRouterModule.forFeature()`: in every module whose providers or controllers inject `TonRouterService`. It takes
  no options and gives the service of the one router.
- A controller with `@EventPattern` handlers needs no import: the router finds handlers in every module of the app.

## How it is built

- An inner options module (`ConfigurableModuleBuilder`, method `forRoot`) holds the options under `MODULE_OPTIONS_TOKEN`.
  It is the package's only global module, so the core finds its options from wherever it is imported.
- The core module is static: API, service, `DiscoveryModule`, `ScheduleModule`. It starts the cron job on init and
  stops it on destroy. Being static, every import of it (from forRoot and from each forFeature) is the same instance.
- `forRoot`, `forRootAsync` and `forFeature` return `TonRouterModule` importing and exporting the core.
- The options module is made global by the package itself, not through the builder's `setExtras`: `setExtras` hands the
  provider a copy of the options, and the router moves its cursor (`fromSeqno`) in the object it was given.

## Errors and edge cases

- `forFeature()` without `forRoot` / `forRootAsync` anywhere in the app: the app fails at start, the core cannot resolve
  `MODULE_OPTIONS_TOKEN`.
- The router's API (`TON_API` inside the core) is not exported: an app's own `TON_API` provider never meets it.

## Tests

`ton-router.module.spec.ts` (no network): with `forRoot` and with `forRootAsync`, two feature modules that import
`forFeature()` get the same `TonRouterService`, an account registered through one is in the other's registry, and the
app has one cron job.
