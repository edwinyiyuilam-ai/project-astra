# Deployment guide

## Local verification

```bash
npm install
npm test
npm run build
npm run preview
```

Run `npm install` in a network-enabled environment first so npm can resolve the dependency graph and create `package-lock.json`. Commit the generated lockfile; after that, `npm ci` can be used for reproducible clean installs and CI runs. The current development container could not resolve `registry.npmjs.org`, so it did not generate or include a lockfile.

The production site is generated in `dist/`.

## GitHub Pages

1. Create a public GitHub repository and push this project to the `main` branch.
2. In the repository settings, open **Pages** and set the source to **GitHub Actions**.
3. Push to `main` or run the **Build and deploy to GitHub Pages** workflow manually.
4. The workflow installs dependencies, runs the tests, builds the static site and deploys `dist/`.
5. Use the URL published by the workflow's deployment environment after the deployment succeeds.

The Vite project uses relative asset paths (`base: './'`) so it can be served from a repository subpath. The included `.github/workflows/deploy.yml` builds and deploys `dist/` on pushes to `main` and supports manual dispatch. The workflow is prepared but has not been run against a real GitHub repository.

## Vercel alternative

Import the repository into Vercel with the Vite preset. Use `npm install` as the install command and `npm run build` as the build command. Set the output directory to `dist`.

No deployment has been performed from the current development environment. Do not publish a link until the repository and hosting workflow actually succeed.
