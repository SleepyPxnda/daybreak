import { describe, expect, it } from 'vitest'
import { appVersionReleaseUrl, appVersionTooltip, formatAppVersion } from '../shared/utils/version'

describe('formatAppVersion', () => {
  it('shows the version when set', () => {
    expect(formatAppVersion('1.9.0', 'abc1234')).toBe('v1.9.0')
  })

  it('shows the commit when no version is set', () => {
    expect(formatAppVersion('', 'abc1234567')).toBe('dev · abc1234')
  })

  it('shows only dev without a commit', () => {
    expect(formatAppVersion('', '')).toBe('dev')
  })
})

describe('appVersionReleaseUrl', () => {
  it('links to the release tag when a version is set', () => {
    expect(appVersionReleaseUrl('SleepyPxnda/daybreak', '1.9.0')).toBe('https://github.com/SleepyPxnda/daybreak/releases/tag/v1.9.0')
  })

  it('is undefined without a version', () => {
    expect(appVersionReleaseUrl('SleepyPxnda/daybreak', '')).toBeUndefined()
  })
})

describe('appVersionTooltip', () => {
  it('combines the name and the formatted version', () => {
    expect(appVersionTooltip('daybreak', '1.9.0', 'abc1234')).toBe('daybreak · v1.9.0')
  })

  it('falls back to dev with a commit', () => {
    expect(appVersionTooltip('daybreak', '', 'abc1234')).toBe('daybreak · dev · abc1234')
  })
})
