import { Logger, Module, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import type { DynamicModule } from "@nestjs/common";
import { DiscoveryModule } from "@nestjs/core";
import { ScheduleModule } from "@nestjs/schedule";

import type { ITonRouterModuleOptions } from "./interfaces/index.js";
import { createTonApi } from "./utils/ton-api.js";
import type { TonApi } from "./utils/ton-api.js";
import { TonRouterService } from "./ton-router.service.js";
import { TON_API } from "./ton-router.constants.js";
import {
  ASYNC_OPTIONS_TYPE,
  ConfigurableModuleClass,
  MODULE_OPTIONS_TOKEN,
  OPTIONS_TYPE,
} from "./ton-router.module-definition.js";

// The router's own API, on the URL of its options; not exported, so it never meets an app's TON_API
const routerApiProvider = {
  provide: TON_API,
  inject: [MODULE_OPTIONS_TOKEN],
  useFactory: ({ apiUrl, apiKey }: ITonRouterModuleOptions): TonApi => {
    return createTonApi(apiUrl, apiKey);
  },
};

// The options of forRoot / forRootAsync: global, so the one router core finds them from any module. Not through the
// builder's setExtras, which would copy the options: the router moves its cursor (fromSeqno) in the object it was given.
@Module({})
class TonRouterOptionsModule extends ConfigurableModuleClass {}

const globalOptions = (definition: DynamicModule): DynamicModule => ({
  ...definition,
  global: true,
  exports: [MODULE_OPTIONS_TOKEN],
});

// The one router of the app: its API, service, block listener and registry. A static module, so every import of it,
// from forRoot and from each forFeature, is the same instance.
@Module({
  imports: [DiscoveryModule, ScheduleModule.forRoot()],
  providers: [routerApiProvider, Logger, TonRouterService],
  exports: [TonRouterService],
})
class TonRouterCoreModule implements OnModuleInit, OnModuleDestroy {
  constructor(private readonly tonRouterService: TonRouterService) {}

  public onModuleInit(): void {
    return this.tonRouterService.init();
  }

  public onModuleDestroy(): void {
    return this.tonRouterService.destroy();
  }
}

// forRoot / forRootAsync once in the app's root module; forFeature in each module that injects TonRouterService
@Module({})
export class TonRouterModule {
  public static forRoot(options: typeof OPTIONS_TYPE): DynamicModule {
    return {
      module: TonRouterModule,
      imports: [globalOptions(TonRouterOptionsModule.forRoot(options)), TonRouterCoreModule],
      exports: [TonRouterCoreModule],
    };
  }

  public static forRootAsync(options: typeof ASYNC_OPTIONS_TYPE): DynamicModule {
    return {
      module: TonRouterModule,
      imports: [globalOptions(TonRouterOptionsModule.forRootAsync(options)), TonRouterCoreModule],
      exports: [TonRouterCoreModule],
    };
  }

  public static forFeature(): DynamicModule {
    return {
      module: TonRouterModule,
      imports: [TonRouterCoreModule],
      exports: [TonRouterCoreModule],
    };
  }
}
