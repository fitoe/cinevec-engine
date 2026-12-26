import path from "node:path";
import { Config } from "@remotion/cli/config";

Config.overrideWebpackConfig((currentConfiguration) => {
  return {
    ...currentConfiguration,
    resolve: {
      ...currentConfiguration.resolve,
      modules: [
        path.resolve(process.cwd(), "node_modules"),
        ...(currentConfiguration.resolve?.modules ?? ["node_modules"]),
      ],
    },
  };
});
