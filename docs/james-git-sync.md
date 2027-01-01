# James's git steps: out of the repo and back into the same repo

Work moves between James's repo and a Claude workspace as a **git bundle**: one file holding commits and branches. Nothing is copied over the working folder, so there is no rsync, nothing ignored gets deleted, and git refuses instead of overwriting.

```
 your repo ──(A: bundle)──► Claude workspace
 your repo ◄──(B: bundle)── Claude workspace
     │
     └──(push)──► GitHub
```

Paste one block at a time. Keep to one Terminal window for each part, because later blocks use what earlier ones set.

## A. Copy FROM your repo, to start a session

**A1. Go to your repo and the branch to work from** (`main`, or a newer branch that hasn't merged yet, such as `heroes-and-chains`).

```sh
cd ~/path/to/City_Salvage
git switch main
git fetch origin --tags
git status -sb
```

You want one line, with no file names and no `ahead` or `behind`. If it says `behind`, run `git pull --ff-only`. If it lists files or says `ahead`, commit and push first.

**A2. Make the file.**

```sh
B=$(git branch --show-current)
F=~/city-salvage-to-claude.bundle
git bundle create $F HEAD $B --remotes --tags
git bundle verify $F
```

It should end with `is okay`. It holds pushed branches, tags and this branch. It has no stashes, `.env` or other ignored files.

**A3. Upload `~/city-salvage-to-claude.bundle`, and send this as your first message.**

> Clone the attached bundle as described in part C of its docs/james-git-sync.md, read AGENTS.md and the "Start here" section of HANDOFF.md, then tell me where we left off and what you need from me before continuing.

## B. Copy INTO your repo, when a session ends

**B1. Set these two.** `F` is the file you downloaded. `W` is the branch Claude says to end up on. **This is the evening's bundle.** The one called `city-salvage-2026-12-28.bundle` is the morning's, which is already merged.

```sh
F=~/Downloads/city-salvage-2026-12-28-evening.bundle
W=heroes-and-chains
```

**B2. Go to your repo and check it's clean.**

```sh
cd ~/path/to/City_Salvage
git fetch origin --tags
git status --short
```

The last command should print nothing. If it lists files, commit or stash them first.

**B3. Check the file.**

```sh
git bundle verify $F
git bundle list-heads $F
```

It should say `is okay`, and list one branch, with the hash Claude gave you.

**B4. Bring the branch in.**

```sh
git switch --detach
git fetch --atomic $F 'refs/heads/*:refs/heads/*'
```

This creates the branch, or fast-forwards it if you have it. The detach is only so that git may update the branch you were on. **If it says `rejected`, nothing changed:** see Problems.

**B5. Switch, and look.**

```sh
git switch $W
git rev-parse --short HEAD
git log --oneline -5
```

The hash should match the one Claude gave you for that branch. To try it:

```sh
npm ci
npm start
```

Open `http://localhost:8080/both`. Ctrl+C stops it.

**B6. Push it.**

```sh
git push -u origin "$W"
```

Never add `--force`.

**B7. Open one PR, into `main`.** This prints the link:

```sh
R=https://github.com/jnissenbaum18/city-salvage
echo "$R/compare/main...${W}?expand=1"
```

- Open it, and paste in the description Claude gave you (`city-salvage-2026-12-28-evening-pr.md`).
- Merge with **"Create a merge commit"**, not squash or rebase, so the hashes in the handoff stay true.
- You don't need PRs for the `phase-*` branches: their commits are all in this one. Close any that are open, or let GitHub mark them merged when this merges.

**B8. After it merges, update `main`.**

```sh
git switch main
git pull --ff-only
```

## Problems

| What you see | What it means | Do this |
|---|---|---|
| `rejected` or `non-fast-forward` at B4 | That branch has commits here that the bundle lacks | `git switch -` to go back, then send a new bundle (part A) and ask Claude to build on it |
| `rejected` at B6 | Someone pushed since the session began | Don't force. Send a new bundle (part A) and ask Claude to merge it |
| `refusing to fetch into branch ... checked out` | Another worktree has that branch out | `git worktree list`, then switch that one to something else |
| `Repository lacks these prerequisite commits` | The bundle is built on commits you don't have | Ask Claude for a full-history bundle |
| `local changes would be overwritten` | The folder wasn't clean | Commit or stash, then repeat from B2 |
| `nothing to commit` | Normal: the bundle already holds the commits | Carry on |
| The PR says it has conflicts | `main` got other changes, or an earlier branch was squashed | Don't resolve it by hand. Send a new bundle (part A, from this branch) and ask Claude to merge `main` |
| You don't want what came in, and haven't pushed | | `git switch main`, then for each branch `git branch -f NAME origin/NAME`, or `git branch -D NAME` if it was new |

If the repo is in a Dropbox folder, let it finish syncing before and after, and don't run git on two computers at once. A clone outside Dropbox is safer.

## C. For Claude

**Receiving a bundle.** Clone it into a new empty directory. `HEAD` is the branch to work from.

```sh
git clone /path/to/upload.bundle city-salvage
cd city-salvage
U='refs/remotes/origin/*:refs/remotes/github/*'
git fetch /path/to/upload.bundle "$U"
```

`github/*` is then what was on GitHub when James made the file. Check it for commits from Peter that the working branch lacks, and tell James before building.

**Handing work back.** Commit with James's git name. James wants one bundle and one PR, so bundle only the newest branch, which contains the others, with its full history:

```sh
git bundle create out.bundle HEAD BRANCH
git bundle verify out.bundle
```

Name the file by date, update parts B1 and B7 to match, write the PR description beside the bundle, and give James the branch's short hash in chat (this file can't contain its own). Rehearse part B in zsh on a clone first. Never push.
