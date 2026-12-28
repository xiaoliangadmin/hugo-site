import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import expressiveCode from "astro-expressive-code";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://www.netlabnote.top",
  output: "static",
  integrations: [
    expressiveCode({
      themes: ["github-light", "github-dark"],
      themeCssSelector: (theme) => `[data-theme='${theme.type}']`,
      styleOverrides: {
        borderRadius: "0.5rem",
        borderColor: "var(--ec-border)",
        codeFontFamily: "var(--font-mono)",
        frames: {
          frameBoxShadowCssValue: "none",
          editorActiveTabBackground: "var(--color-surface)",
          editorTabBarBackground: "var(--color-surface)",
          terminalTitlebarBackground: "var(--color-surface)",
          terminalTitlebarBorderBottomColor: "var(--ec-border)",
          editorTabBarBorderBottomColor: "var(--ec-border)",
        },
      },
    }),
    sitemap(),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
