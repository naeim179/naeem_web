# Private writeup studio

The studio is not linked in public navigation and returns 404 until configured. Its page and publishing API only accept GitHub identity ID `130230895` (`naeim179`), and the page is marked noindex.

Create a GitHub OAuth App under the owner's GitHub Developer settings:

- Homepage URL: `https://naim-workspace.vercel.app`
- Authorization callback URL: `https://naim-workspace.vercel.app/api/auth/callback/github`

Configure these secrets for the Vercel **Production** environment only: `AUTH_SECRET` (random 32+ byte secret), `AUTH_GITHUB_ID` (OAuth client ID), `AUTH_GITHUB_SECRET` (OAuth client secret), and `STUDIO_GITHUB_TOKEN` (fine-grained GitHub personal access token for this repository only, with Contents read/write). Do not commit or share their values. Redeploy production after setting them.

Open `/studio` directly to sign in. GitHub sign-in requests only identity access; the repository-scoped token commits changes directly to main. Vercel deploys each change automatically. Each upload is limited to five files of 2 MB, up to 3 MB combined.
