import { Logger, Module, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { DiscoveryModule } from "@nestjs/core";
import { ScheduleModule } from "@nestjs/schedule";

import type { ITonRouterModuleOptions } from "./interfaces/index.js";
import { createTonApi } from "./utils/ton-api.js";
import type { TonApi } from "./utils/ton-api.js";
import { TonRouterService } from "./ton-router.service.js";
import { TON_API } from "./ton-router.constants.js";
import { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } from "./ton-router.module-definition.js";

// The router's own API, on the URL of its options; not exported, so it never meets an app's TON_API
const routerApiProvider = {
  provide: TON_API,
  inject: [MODULE_OPTIONS_TOKEN],
  useFactory: ({ apiUrl, apiKey }: ITonRouterModuleOptions): TonApi => {
    return createTonApi(apiUrl, apiKey);
  },
};

@Module({
  imports: [DiscoveryModule, ScheduleModule.forRoot()],
  providers: [routerApiProvider, Logger, TonRouterService],
  exports: [TonRouterService],
})
export class TonRouterModule extends ConfigurableModuleClass implements OnModuleInit, OnModuleDestroy {
  constructor(private readonly tonRouterService: TonRouterService) {
    super();
  }

  public onModuleInit(): void {
    return this.tonRouterService.init();
  }

  public onModuleDestroy(): void {
    return this.tonRouterService.destroy();
  }
}
