import type { Ffi } from '../../ffi/types';
import type { InteractionFilters } from '../types';
import { ffiFnMapping } from './arguments';
import { FnValidationStatus } from './types';

describe('pactffiVerifierSetFilterInfo', () => {
  const handle = 1;
  const setFilterInfo = vi.fn();
  const ffi = { pactffiVerifierSetFilterInfo: setFilterInfo } as unknown as Ffi;

  const execute = (interactions?: InteractionFilters) =>
    ffiFnMapping.pactffiVerifierSetFilterInfo.validateAndExecute(ffi, handle, {
      providerBaseUrl: 'http://localhost',
      interactions,
    });

  beforeEach(() => {
    setFilterInfo.mockClear();
    vi.stubEnv('PACT_DESCRIPTION', undefined);
    vi.stubEnv('PACT_PROVIDER_STATE', undefined);
    vi.stubEnv('PACT_PROVIDER_NO_STATE', undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ['no filter', undefined],
    ['an empty filter', {}],
    ['empty lists', { byDescription: [], byState: [] }],
  ])('does nothing when given %s', (_, interactions) => {
    expect(execute(interactions).status).toBe(FnValidationStatus.IGNORE);
    expect(setFilterInfo).not.toHaveBeenCalled();
  });

  it('matches any of the given descriptions', () => {
    expect(execute({ byDescription: ['get org', 'list orgs'] }).status).toBe(
      FnValidationStatus.SUCCESS,
    );
    expect(setFilterInfo).toHaveBeenCalledWith(
      handle,
      '^(?:get org|list orgs)$',
      '',
      false,
    );
  });

  it('sets both filters when given descriptions and states', () => {
    execute({ byDescription: ['get org'], byState: ['org exists'] });
    expect(setFilterInfo).toHaveBeenCalledWith(
      handle,
      '^(?:get org)$',
      '^(?:org exists)$',
      false,
    );
  });

  it('treats regular expression characters as plain text', () => {
    const description = 'get /orgs?id=[1] (v1.0) | a\\b^$*+{2}';
    execute({ byDescription: [description] });

    const pattern = new RegExp(setFilterInfo.mock.calls[0][1]);
    expect(pattern.test(description)).toBe(true);
    expect(pattern.test('get /orgs')).toBe(false);
  });

  it.each([
    ['PACT_DESCRIPTION', ['from env', '', false]],
    ['PACT_PROVIDER_STATE', ['', 'from env', false]],
    ['PACT_PROVIDER_NO_STATE', ['', '', true]],
  ])('uses %s instead of the option when it is set', (name, expected) => {
    vi.stubEnv(name, 'from env');
    execute({ byDescription: ['get org'], byState: ['org exists'] });

    expect(setFilterInfo).toHaveBeenCalledTimes(1);
    expect(setFilterInfo).toHaveBeenCalledWith(handle, ...expected);
  });
});
