# @ethberry/nestjs-router-ton

Reads TON one masterchain block at a time, with its shard blocks, and hands the incoming messages of watched accounts to Nest controllers, the way `@ethberry/nestjs-router-eth` hands EVM logs.

## Peers

`@nestjs/common`, `@nestjs/core`, `@nestjs/microservices`, `@nestjs/schedule`, `cron`, `@ton/core`, `rxjs`. `@nestjs/config` is an optional peer: only the `/providers` entry needs it.

## Exports

`@ethberry/nestjs-router-ton` (no `@nestjs/config`):

- `TonRouterModule`: `forRoot` / `forRootAsync` (with `ITonRouterModuleOptions`) once, in the app's root module; `forFeature()` in each module that injects `TonRouterService`. The app has one router (API, service, block listener, registry), however many modules import `forFeature()`. No module of the package is global except the inner one that holds the options.
- `TonRouterService`.
- `TonRouterService`: `updateRegistry({ contractType, contractAddress })`, `getRegistry()`, `getLastProcessedSeqno()`, `getJettonWalletAddress(master, owner)`, `listen()` (one run; the cron calls it).
- `TonEventType` (`Transfer`, `TransferNotification`, `Excesses`, `Bounce`, `Message`), `TonOpcode`, `BLOCK_EVENT`, `TON_API` (the API token), `createTonApi(url, apiKey?)`, `parseMessage(boc)`.
- Types: `ITonMessage`, `IBlockEvent`, `ILogEvent`, `IContractOptions`, `ITonTransaction`, `ITonRouterModuleOptions`, `TonApi`.

`@ethberry/nestjs-router-ton/providers`: `tonApiProvider` (`TON_API`, the app's own API from `TON_API_URL`, required, and `TON_API_KEY`, if any, through `ConfigService`). The router does not use it.

## Configuration

- Module options (`ITonRouterModuleOptions`): `apiUrl` and `apiKey?` (TON Center HTTP API v2 the router reads and its key; its own API, not exported), `fromSeqno` (the masterchain block to start from), `chunkSize` (masterchain blocks per run, default 20; also the most a failed run reads again), `cron`, `debug`. After a failed run the next cron ticks are skipped, doubling up to 15.

## Example

```ts
// once, in the app's root module
@Module({
  imports: [
    TonRouterModule.forRootAsync({
      imports: [ConfigModule, SettingsModule],
      inject: [ConfigService, SettingsService],
      useFactory: async (config: ConfigService, settings: SettingsService) => ({
        apiUrl: config.getOrThrow<string>("TON_API_URL"),
        apiKey: config.get<string>("TON_API_KEY"),
        fromSeqno: Number(await settings.retrieveByKey("TON_SEQNO")) + 1,
        cron: CronExpression.EVERY_10_SECONDS,
        debug: false,
      }),
    }),
    PaymentModule,
  ],
})
export class AppModule {}

// in each module that injects TonRouterService
@Module({
  imports: [TonRouterModule.forFeature(), SettingsModule],
  controllers: [PaymentController],
})
export class PaymentModule {}

@Controller()
export class PaymentController {
  constructor(private readonly tonRouterService: TonRouterService, private readonly settings: SettingsService) {}

  public onModuleInit() {
    this.tonRouterService.updateRegistry({ contractType: "MERCHANT", contractAddress: [merchantAddress] });
  }

  @EventPattern({ contractType: "MERCHANT", eventName: TonEventType.TRANSFER })
  public transfer(@Payload() event: ILogEvent<ITonMessage>) {
    // event.args: { lt, hash, from, to, value, op, comment }
  }

  @EventPattern({ contractType: "MERCHANT", eventName: TonEventType.TRANSFER_NOTIFICATION })
  public async jetton(@Payload() event: ILogEvent<ITonMessage>) {
    // a real notification comes from the merchant's jetton wallet of a trusted master
    const expected = await this.tonRouterService.getJettonWalletAddress(usdtMaster, merchantAddress);
    if (event.args.from !== expected) {
      return; // spoofed
    }
    // event.args: { jettonAmount, sender, comment, ... }
  }

  // after every handler of the range has finished: save the cursor
  @EventPattern({ eventName: BLOCK_EVENT })
  public block(@Payload() event: ILogEvent<IBlockEvent>) {
    return this.settings.update("TON_SEQNO", String(event.args.seqno));
  }
}
```

## Writing handlers

- **Each event once.** A handler that throws or rejects is logged and skipped; its event is not delivered again. Handle your own failures (retry inside the handler, an outbox). After a restart before the cursor was saved, the range since the last save comes again: record a payment once per `lt` and `hash`.
- One event per incoming internal message of a watched account: `Transfer` (coins, with `comment` for op 0), `TransferNotification` (jettons: `jettonAmount`, `sender`, `comment` of the forward payload), `Excesses`, `Bounce`, `Message` (any other `op`, and any body that does not parse as its opcode says). Addresses in args are raw (`0:…`); register in any form.
- A payment counts when its coins stayed on the account:
  - a message bounced back to its sender gives no event to the receiver; the sender gets `Bounce`;
  - a transaction marked aborted but not bounced (a non-bounceable message, or a payment to an uninitialized wallet) kept the coins and gives `Transfer`;
  - an external message (the account's own send) gives nothing.
- `TransferNotification` can be sent by anyone: accept it only when `from` equals `getJettonWalletAddress(master, merchant)` for a master you trust (the reader asks the master once per owner and keeps the answer). A jetton transfer without `forward_ton_amount` sends no notification; it is seen only by watching the jetton wallet itself.
- The second handler argument is the transaction as `getBlockTransactionsExt` returned it (`data` is its BOC).
- Save the cursor in the `block` handler: it runs after every handler of the range has finished.

How it works, in full: [docs/block-reader.md](docs/block-reader.md).
