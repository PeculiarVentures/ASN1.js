import fs from "node:fs";
import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import starlightLinksValidator from "starlight-links-validator";
import starlightSidebarTopics from "starlight-sidebar-topics";
import { createStarlightTypeDocPlugin } from "starlight-typedoc";
import packageJSON from "../package.json" with { type: "json" };
import runnableExamples from "./plugins/runnable-examples";

const [typeDoc, typeDocSidebarGroup] = createStarlightTypeDocPlugin();

// Examples moved from /docs/examples/ to /examples/; keeps the old links working.
const exampleRedirects = Object.fromEntries(
  fs
    .globSync("**/*.{md,mdx}", { cwd: new URL("./src/content/docs/examples", import.meta.url) })
    .map((file) => file.replace(/\.mdx?$/, "").replace(/(^|\/)index$/, ""))
    .map((page) => [`/docs/examples/${page}`.replace(/\/$/, ""), `/examples/${page}${page ? "/" : ""}`]),
);

export default defineConfig({
  site: "https://asn1js.org",
  redirects: exampleRedirects,
  vite: {
    plugins: [runnableExamples()],
  },
  integrations: [
    starlight({
      title: "asn1js",
      description: packageJSON.description,
      favicon: "/img/favicon.ico",
      logo: {
        light: "./public/img/logo_r3_light.svg",
        dark: "./public/img/logo_r3.svg",
        alt: "asn1js",
        replacesTitle: true,
      },
      social: [{ icon: "github", label: "GitHub", href: "https://github.com/PeculiarVentures/ASN1.js" }],
      customCss: ["./src/styles/custom.css"],
      components: {
        PageFrame: "./src/components/PageFrame.astro",
        // Topic links live in the header (SocialIcons), so the sidebar skips the plugin's topic list.
        Sidebar: "@astrojs/starlight/components/Sidebar.astro",
        SiteTitle: "./src/components/SiteTitle.astro",
        SocialIcons: "./src/components/SocialIcons.astro",
        ThemeSelect: "./src/components/ThemeSelect.astro",
      },
      expressiveCode: { themes: ["one-dark-pro", "one-light"] },
      head: [
        { tag: "meta", attrs: { property: "og:image", content: "https://asn1js.org/img/card.png" } },
        { tag: "meta", attrs: { name: "twitter:card", content: "summary_large_image" } },
      ],
      plugins: [
        starlightLinksValidator(),
        // Before typeDoc, which fills typeDocSidebarGroup in the sidebar this plugin writes.
        starlightSidebarTopics(
          [
            {
              label: "Documentation",
              link: "/docs/installation/",
              items: [{ label: "Getting started", items: ["docs/installation", { label: "API overview", slug: "docs/api/readme" }] }, typeDocSidebarGroup],
            },
            {
              label: "Examples",
              link: "/examples/",
              items: [
                "examples",
                { label: "Basics", items: [{ autogenerate: { directory: "examples/basics" } }] },
                { label: "Schemas", items: [{ autogenerate: { directory: "examples/schemas" } }] },
                { label: "Real-world data", items: [{ autogenerate: { directory: "examples/real-world" } }] },
              ],
            },
          ],
          // The splash home page has no sidebar.
          { exclude: ["/"] },
        ),
        typeDoc({
          entryPoints: ["../src/index.ts"],
          tsconfig: "../tsconfig.json",
          output: "docs/api",
          sidebar: { label: "API", collapsed: false },
          typeDoc: {
            skipErrorChecking: true,
            disableSources: true,
          },
        }),
      ],
    }),
  ],
});
