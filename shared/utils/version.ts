const COMMIT_SHORT_LENGTH = 7

function shortCommit(commit: string): string {
  return commit.slice(0, COMMIT_SHORT_LENGTH)
}

export function formatAppVersion(version: string, commit: string): string {
  if (version) return `v${version}`
  if (commit) return `dev · ${shortCommit(commit)}`
  return 'dev'
}

export function appVersionReleaseUrl(repo: string, version: string): string | undefined {
  if (!version) return undefined
  return `https://github.com/${repo}/releases/tag/v${version}`
}

export function appVersionTooltip(name: string, version: string, commit: string): string {
  return `${name} · ${formatAppVersion(version, commit)}`
}
