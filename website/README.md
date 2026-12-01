# Website

This website is built with [Astro](https://astro.build) and [Starlight](https://starlight.astro.build).

### Installation

The examples run against the library source in `../src`, so install the library's dependencies too:

```
$ (cd .. && npm ci)
$ npm install
```

### Local Development

```
$ npm run dev
```

This command starts a local development server. Most changes are reflected live without having to restart the server.

### Build

```
$ npm run build
```

This command generates static content into the `dist` directory, including the API reference generated from `../src` by TypeDoc. Run `npm run preview` to serve it locally, `npm run check:examples` to run the bundled examples, and `npm run typecheck` to typecheck the site's own code.

### Examples

Each example in `src/content/docs/examples` is a `*.example.ts` script with an `.mdx` page that shows it with a **Run** button (`<RunnableExample file="basics/decode" />`). Examples:

- import only from `asn1js`, with each import on one line;
- print results with `console.log`, which the Run button shows below the code;
- are typechecked against the library source in the website workflow. To run the check locally, run `npm ci && npx tsc --noEmit -p website/src/content/docs/examples` in the repository root.
