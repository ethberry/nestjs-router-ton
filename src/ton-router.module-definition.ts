import { ConfigurableModuleBuilder } from "@nestjs/common";

import { ITonRouterModuleOptions } from "./interfaces/index.js";

export const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN, OPTIONS_TYPE, ASYNC_OPTIONS_TYPE } =
  new ConfigurableModuleBuilder<ITonRouterModuleOptions>().setClassMethodName("forRoot").build();
