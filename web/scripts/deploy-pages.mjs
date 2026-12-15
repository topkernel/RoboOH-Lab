// Builds the bench for a static host and puts the build on a branch of its own, the way GitHub
// Pages serves a site ("Deploy from a branch"). Nothing about where the site ends up is written
// here: the build is relative (base `./`, see `build` in package.json), so it opens under any
// path, on any host; and the branch and the remote are arguments.
//
//   pnpm deploy:pages                          # the branch `RoboSim` of `origin`
//   pnpm deploy:pages -- --branch site         # another branch
//   pnpm deploy:pages -- --remote upstream     # another remote
//   pnpm deploy:pages -- --dry-run             # build and say what would go, but push nothing
//
// The branch also comes from the environment (`RoboSim_PAGES_BRANCH`, then `RoboSim`), and the
// remote from `RoboSim_PAGES_REMOTE`, then `origin`.
//
// The branch holds the build and nothing else: every deploy is one commit on top of the branch's
// last one, made with a temporary index, so the working tree is never touched.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const web = fileURLToPath(new URL('..', import.meta.url))
const root = join(web, '..')
const dist = join(web, 'dist')

function said(flag) {
  return process.argv.includes(flag)
}

function argument(flag) {
  const at = process.argv.indexOf(flag)
  return at === -1 ? undefined : process.argv[at + 1]
}

const branch = argument('--branch') ?? process.env.RoboSim_PAGES_BRANCH ?? 'RoboSim'
const remote = argument('--remote') ?? process.env.RoboSim_PAGES_REMOTE ?? 'origin'
const dryRun = said('--dry-run')

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', cwd: root, ...options })
  if (result.status !== 0) throw new Error(`${command} ${args.join(' ')} 以 ${result.status} 结束`)
}

function git(args, env = process.env) {
  const result = spawnSync('git', args, { cwd: root, env, encoding: 'utf8' })
  if (result.status !== 0) throw new Error(`git ${args.join(' ')}：${result.stderr.trim()}`)
  return result.stdout.trim()
}

/** A ref's commit, or '' when there is no such ref. */
function tip(ref) {
  const result = spawnSync('git', ['rev-parse', '--verify', '--quiet', ref], { cwd: root, encoding: 'utf8' })
  return result.status === 0 ? result.stdout.trim() : ''
}

// 1. The build: relative to wherever it is served from (`build` in package.json).
run('pnpm', ['-s', 'run', 'build'], { cwd: web })
// GitHub Pages would otherwise run Jekyll over the site first.
writeFileSync(join(dist, '.nojekyll'), '')

// 2. The build as one commit on the branch, on top of where the branch is (here, or on the remote).
const scratch = mkdtempSync(join(tmpdir(), 'RoboSim-pages-'))
const index = { GIT_INDEX_FILE: join(scratch, 'index') }
try {
  git(['read-tree', '--empty'], index)
  git(['--work-tree', dist, 'add', '-A', '-f'], index)
  const tree = git(['write-tree'], index)
  // On top of where the branch is on the remote, so that the push is a fast-forward; a branch
  // that is only here comes next; a new branch has no parent.
  spawnSync('git', ['fetch', '--quiet', remote, branch], { cwd: root })
  const parent =
    tip(`refs/remotes/${remote}/${branch}`) || tip(`refs/heads/${branch}`)
  const deployed = git(['log', '-1', '--format=%h %s', 'HEAD'])
  const commit = git(['commit-tree', tree, '-m', `部署 ${deployed}`, ...(parent ? ['-p', parent] : [])])
  const files = git(['ls-tree', '-r', '--name-only', tree]).split('\n')
  const size = files.reduce((sum, path) => sum + statSync(join(dist, path)).size, 0)
  console.log(`${branch} ← ${commit.slice(0, 8)}（${deployed}）：${files.length} 个文件，${(size / 1048576).toFixed(1)} MB`)
  if (dryRun) {
    console.log('试运行：什么都没有推送。')
  } else {
    git(['update-ref', `refs/heads/${branch}`, commit])
    run('git', ['push', remote, `${branch}:${branch}`])
  }
} finally {
  if (existsSync(scratch)) rmSync(scratch, { recursive: true, force: true })
}
