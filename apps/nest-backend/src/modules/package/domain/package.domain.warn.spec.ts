import { describe, it, expect } from 'vitest';

import {
  PACKAGE_NAME_PATTERN,
  PACKAGE_VERSION_PATTERN,
  joinContributors,
} from '#src/modules/package/domain/package.domain.ts';

describe('package values other systems depend on', () => {
  it('keeps the name pattern NetLogo and the frontend build URLs from', () => {
    expect(PACKAGE_NAME_PATTERN).toBe('^[a-z](?:[-_]?[a-z0-9])*$');
  });

  it('keeps the version pattern the frontend mirrors', () => {
    expect(PACKAGE_VERSION_PATTERN).toBe('^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)(\\.(0|[1-9]\\d*))?$');
  });

  it('keeps the separator stored contributor columns were joined with', () => {
    expect(joinContributors(['Ada Lovelace', 'Alan Turing'])).toBe('Ada Lovelace, Alan Turing');
  });
});
