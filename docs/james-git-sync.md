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

**A1. Go to your repo and the branch to work from** (`main`, or a newer `phase-*` branch that hasn't merged yet).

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

**B1. Set these two.** `F` is the file you downloaded. `W` is the branch Claude says to end up on.

```sh
F=~/Downloads/city-salvage-2026-12-27.bundle
W=phase-8-multiplayer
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

It should say `is okay`, and list the branches and hashes Claude gave you.

**B4. Bring the branches in.**

```sh
git switch --detach
git fetch --atomic $F 'refs/heads/*:refs/heads/*'
```

This creates new branches and fast-forwards existing ones, all or none. The detach is only so that git may update the branch you were on. **If it says `rejected`, nothing changed:** see Problems.

**B5. Switch, and look.**

```sh
git switch $W
git rev-parse --short HEAD
git log --oneline -15
```

The hash should match the one Claude gave you for that branch. To try it:

```sh
npm ci
npm start
```

Open `http://localhost:8080/both`. Ctrl+C stops it.

**B6. Push every branch that came in.**

```sh
H=$(git bundle list-heads $F)
N=($(echo "$H" | sed -n 's#.*/heads/##p'))
git push --atomic -u origin "${N[@]}"
```

All or none again. Never add `--force`.

**B7. Open the PRs, oldest branch first,** each with "Create a merge commit":

1. `phase-3-economy` into `main`
2. `phase-4-ai` into `main`, once 1 has merged
3. `phase-5-factory` into `main`, once 2 has merged
4. `phase-6-content` into `main`, once 3 has merged
5. `phase-7-pve` into `main`, once 4 has merged
6. `phase-8-multiplayer` into `main`, once 5 has merged

Later phases carry on the same way. Squashing would make the next branch in the stack conflict.

## Problems

| What you see | What it means | Do this |
|---|---|---|
| `rejected` or `non-fast-forward` at B4 | That branch has commits here that the bundle lacks | `git switch -` to go back, then send a new bundle (part A) and ask Claude to build on it |
| `rejected` at B6 | Someone pushed since the session began | Don't force. Send a new bundle (part A) and ask Claude to merge it |
| `refusing to fetch into branch ... checked out` | Another worktree has that branch out | `git worktree list`, then switch that one to something else |
| `Repository lacks these prerequisite commits` | The bundle is built on commits you don't have | Ask Claude for a full-history bundle |
| `local changes would be overwritten` | The folder wasn't clean | Commit or stash, then repeat from B2 |
| `nothing to commit` | Normal: the bundle already holds the commits | Carry on |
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

**Handing work back.** Commit on the phase branches with James's git name, then bundle every branch of the stack with its full history, from a checkout of the newest:

```sh
git bundle create out.bundle HEAD BRANCH_1 BRANCH_2
git bundle verify out.bundle
```

Name the file by date, update part B1 to that name and branch, and give James each branch's short hash in chat (this file can't contain its own). Never push.
