# Media Architecture

## What was measured

| Location | Size | Files |
|---|---|---|
| `frontend/src/assets` | **830 MB** | — |
| `frontend/src/assets/products` | 741 MB | 348 |
| `frontend/src/assets/images` | 82 MB | 62 |
| `frontend/src/assets/icons` | 6.9 MB | — |
| `.git` | **645 MB** | — |

## The 741 MB `products/` folder is dead weight

Six independent checks, all zero:

| Check | Result |
|---|---|
| JS imports of `assets/products` | 0 |
| CSS `url()` references | 0 |
| `require.context` dynamic imports | none |
| `public/` references | none (sitemap hits are URL paths, not files) |
| JSON manifests | none |
| Test references | 0 |

Product images are **not served from the bundle at all**. `utils/productImages.js`
resolves them from the backend (`imageSrc(url, apiBase)`), and every product slot
renders `PlaceholderImg` until the owner supplies cloud image IDs.

So 741 MB — 348 files across per-product folders — is committed to the repository
and referenced by nothing.

## Why deleting it would NOT fix the problem

This is the part that matters, and it is easy to get wrong.

The files were added in commit `ca8a726` and are in the object database. `.git` is
645 MB **because of them**. Removing the working-tree files in a new commit:

- does **not** shrink `.git`
- does **not** shrink a fresh `git clone`
- only stops them being copied into `frontend/build`

The acceptance criterion "source repository size is significantly reduced" cannot
be met by a delete commit. The blobs stay in history until history is rewritten.

History rewriting is explicitly forbidden by the working rules, so this cannot be
done without the owner's decision.

## The three real options

| Option | Effect | Cost |
|---|---|---|
| **A. Delete in a new commit** | Working tree −741 MB. Clone size unchanged. | Trivial, but does not meet the goal |
| **B. `git filter-repo` on history** | Clone size drops to roughly 100 MB | **Rewrites history** — needs explicit approval, breaks every existing clone |
| **C. Fresh repository, clean import** | Clone size small, history clean | New repo, old one archived |

**Recommendation: C**, at a quiet moment. Option B is technically effective but
rewrites history, which the rules forbid me from doing unilaterally. Option A is
cosmetic and would create a false impression of progress.

## Also noted

- `assets/products/Rudraksh` (53 MB) and `assets/products/rudraksha` (42 MB) differ
  only by case. On a case-insensitive filesystem (macOS, Windows) these collide.
- Two video files are 29 MB and 10 MB. Five product videos totalling ~10 MB are
  genuinely imported by JS, so those must stay until they are moved to a CDN.
- Only **31** assets are imported by JavaScript at all — the rest of the 830 MB is
  unreferenced.

## What I did not do

I did not delete anything. Deleting 348 files is irreversible in a working tree, it
would not achieve the stated goal, and the brief's own rule is to prove assets
unused *and* verify migration before removing originals. The proof is above; the
migration (to object storage) is not possible without credentials.
