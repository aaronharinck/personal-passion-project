export default defineNuxtConfig({
  compatibilityDate: "2025-01-01",
  devtools: { enabled: true },
  css: ["~/assets/css/main.css"],
  routeRules: {
    "/play": {
      headers: {
        "X-Robots-Tag": "noindex, nofollow, noarchive",
      },
    },
    "/play/**": {
      headers: {
        "X-Robots-Tag": "noindex, nofollow, noarchive",
      },
    },
  },
  app: {
    head: {
      title: "Play President Online",
      titleTemplate: "%s | Cardjes",
      htmlAttrs: { lang: "en" },
      link: [
        {
          rel: "icon",
          type: "image/png",
          href: "/favicon-96x96.png",
          sizes: "96x96",
        },
        { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
        { rel: "shortcut icon", href: "/favicon.ico" },
        {
          rel: "apple-touch-icon",
          sizes: "180x180",
          href: "/apple-touch-icon.png",
        },
        { rel: "manifest", href: "/site.webmanifest" },
      ],
      meta: [
        {
          name: "description",
          content:
            "Play President online with friends in fast rounds. Join rooms instantly, use wildcards, and have fun!",
        },
        { name: "application-name", content: "Cardjes" },
        { name: "apple-mobile-web-app-title", content: "Cardjes" },
        { name: "theme-color", content: "#ffffff" },
        { property: "og:site_name", content: "Cardjes" },
        { property: "og:type", content: "website" },
        { property: "og:title", content: "Cardjes | Play President Online" },
        {
          property: "og:description",
          content:
            "Play President online with friends in fast rounds. Join rooms instantly, use wildcards, and have fun!",
        },
        { name: "twitter:card", content: "summary" },
        { name: "twitter:title", content: "Cardjes | Play President Online" },
        {
          name: "twitter:description",
          content:
            "Play President online with friends in fast rounds. Join rooms instantly, use wildcards, and have fun!",
        },
      ],
    },
  },
});
