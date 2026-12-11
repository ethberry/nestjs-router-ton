// The entry `@ethberry/nestjs-router-ton/providers`: the app's own API from TON_API_URL and TON_API_KEY through
// @nestjs/config. The router itself does not use it: it reads the `apiUrl` and `apiKey` of its options.
import { ConfigService } from "@nestjs/config";

import { TON_API } from "../ton-router.constants.js";
import { createTonApi } from "../utils/ton-api.js";
import type { TonApi } from "../utils/ton-api.js";

export const tonApiProvider = {
  provide: TON_API,
  inject: [ConfigService],
  useFactory: (configService: ConfigService): TonApi => {
    return createTonApi(configService.getOrThrow<string>("TON_API_URL"), configService.get<string>("TON_API_KEY"));
  },
};
