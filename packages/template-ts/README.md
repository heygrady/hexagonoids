# @heygrady/template-ts

A TypeScript package template with dual CJS/ESM builds, testing, and linting configured.

## Installation

This package is hosted on [GitHub Packages](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry). You'll need to configure your package manager to use the GitHub Packages registry for the `@heygrady` scope.

### Yarn (v2+)

Add to your `.yarnrc.yml`:

```yaml
npmScopes:
  heygrady:
    npmAlwaysAuth: true
    npmRegistryServer: "https://npm.pkg.github.com"
```

Then install:

```bash
yarn add @heygrady/template-ts
```

### npm

Create a `.npmrc` file in your project root:

```
@heygrady:registry=https://npm.pkg.github.com
```

Then install:

```bash
npm install @heygrady/template-ts
```

## Usage

This package supports both CJS and ESM formats. You will see `cjs`, `esm` and `types` builds in the `dist` folder to support Common JS, ECMAScript Modules and TypeScript respectively. In practice you should be able to import it however you prefer and it will just work.

### TypeScript and ESM (preferred)

Node ESM and TypeScript support the same modern syntax for imports.

```ts
import { message } from '@heygrady/template-ts'

console.log(message)
```

### CJS

Legacy Node supports Common JS require syntax for imports.

```js
const { message } = require('@heygrady/template-ts')  

console.log(message)
```

## Development

Run these from the root of the repo:

```sh
# build this package, and what it depends on
yarn workspace @heygrady/template-ts build

# format, lint and types; `format` fixes what it can
yarn workspace @heygrady/template-ts check
yarn workspace @heygrady/template-ts format

# test
yarn workspace @heygrady/template-ts test
```
