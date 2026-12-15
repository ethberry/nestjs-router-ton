import { Injectable, Module } from "@nestjs/common";
import type { DynamicModule } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import { CronExpression, SchedulerRegistry } from "@nestjs/schedule";
import { afterEach, describe, expect, it } from "vitest";

import type { ITonRouterModuleOptions } from "./interfaces/index.js";
import { TonRouterModule } from "./ton-router.module.js";
import { TonRouterService } from "./ton-router.service.js";

// forRoot / forRootAsync once, forFeature in many modules: still one router (one service, one block listener, one
// registry). No network: nothing here reads a block.

const options: ITonRouterModuleOptions = {
  // the API is never asked: the cron job is not run
  apiUrl: "http://localhost:8182",
  fromSeqno: 1,
  debug: false,
  cron: CronExpression.EVERY_HOUR,
};

const contract = { contractType: "MERCHANT", contractAddress: ["0:" + "1".repeat(64)] };

@Injectable()
class FirstFeatureService {
  constructor(public readonly tonRouterService: TonRouterService) {}
}

@Module({ imports: [TonRouterModule.forFeature()], providers: [FirstFeatureService] })
class FirstFeatureModule {}

@Injectable()
class SecondFeatureService {
  constructor(public readonly tonRouterService: TonRouterService) {}
}

@Module({ imports: [TonRouterModule.forFeature()], providers: [SecondFeatureService] })
class SecondFeatureModule {}

async function createApp(root: DynamicModule): Promise<TestingModule> {
  const moduleRef = await Test.createTestingModule({
    imports: [root, FirstFeatureModule, SecondFeatureModule],
  }).compile();
  await moduleRef.init();
  return moduleRef;
}

describe("TonRouterModule", function () {
  const modules: TestingModule[] = [];

  afterEach(async function () {
    await Promise.all(modules.splice(0).map(moduleRef => moduleRef.close()));
  });

  it.each([
    ["forRoot", () => TonRouterModule.forRoot(options)],
    ["forRootAsync", () => TonRouterModule.forRootAsync({ useFactory: () => options })],
  ])("%s with forFeature in two modules makes one router", async function (_, root) {
    const moduleRef = await createApp(root());
    modules.push(moduleRef);
    const first = moduleRef.get(FirstFeatureService).tonRouterService;
    const second = moduleRef.get(SecondFeatureService).tonRouterService;

    first.updateRegistry(contract);

    expect(second).toBe(first);
    expect(second.getRegistry()).toEqual([contract]);
    expect(moduleRef.get(SchedulerRegistry).getCronJobs().size).toEqual(1);
  });
});
