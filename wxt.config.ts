import { defineConfig } from "wxt";

export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  manifest: {
    name: "Galaxy",
    description:
      "Galaxy tracks AI chat context and exports structured context capsules.",
    action: {},
    permissions: ["storage"],
    host_permissions: ["https://claude.ai/*", "https://chatgpt.com/*", "https://openrouter.ai/*"],
    web_accessible_resources: [
      {
        resources: ["*.css"],
        matches: ["https://claude.ai/*", "https://chatgpt.com/*"],
      },
    ],
  },
});
