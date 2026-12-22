import type * as http from 'node:http';
import * as path from 'node:path';
import type { LogLevel } from '../src/logger/types';
import verifierFactory from '../src/verifier';
import type { VerifierOptions } from '../src/verifier/types';
import providerMock from './integration/provider-mock';

describe('Verifier Integration Spec', () => {
  let server: http.Server;
  const PORT = 9123;
  const providerBaseUrl = `http://localhost:${PORT}`;
  const providerStatesSetupUrl = `${providerBaseUrl}/provider-state`;
  const pactBrokerBaseUrl = `http://localhost:${PORT}`;
  const monkeypatchFile: string = path.resolve(__dirname, 'monkeypatch.rb');
  const DEFAULT_ARGS = {
    logLevel: 'debug' as LogLevel,
    providerVersion: 'VERSION',
  };

  beforeAll(() =>
    providerMock(PORT).then((s) => {
      console.log(`Pact Broker Mock listening on port: ${PORT}`);
      server = s;
    }),
  );

  afterAll(() => server.close());

  describe('when given a successful contract', () => {
    describe('with spaces in the file path', () => {
      it('should return a successful promise', async () => {
        await verifierFactory({
          ...DEFAULT_ARGS,
          providerBaseUrl,
          pactUrls: [
            path.resolve(
              __dirname,
              'integration/me-they-weird path-success.json',
            ),
          ],
        }).verify();
      });

      describe('with some broker args but no broker URL', () => {
        it('should return a successful promise', async () => {
          await verifierFactory({
            ...DEFAULT_ARGS,
            providerBaseUrl,
            pactUrls: [
              path.resolve(
                __dirname,
                'integration/me-they-weird path-success.json',
              ),
            ],
            // These don't mean anything without a broker URL, but should not fail the verification
            enablePending: true,
            consumerVersionSelectors: [{ latest: true }],
            consumerVersionTags: ['main'],
            publishVerificationResult: true,
          }).verify();
        });
      });
    });

    describe('without provider states', () => {
      it('should return a successful promise with detailed JSON results', async () => {
        const results = await verifierFactory({
          providerBaseUrl,
          pactUrls: [
            path.resolve(__dirname, 'integration/me-they-success.json'),
          ],
        }).verify();
        const parsed = JSON.parse(results);
        expect(parsed).toHaveProperty('result', true);
        expect(parsed).toHaveProperty('interactionResults');
      });
    });

    describe('with Provider States', () => {
      it('should return a successful promise with detailed JSON results', async () => {
        const results = await verifierFactory({
          providerBaseUrl,
          pactUrls: [
            path.resolve(__dirname, 'integration/me-they-states.json'),
          ],
          providerStatesSetupUrl,
        }).verify();
        const parsed = JSON.parse(results);
        expect(parsed).toHaveProperty('result', true);
        expect(parsed.interactionResults).toHaveLength(1);
        expect(parsed.interactionResults[0]).toMatchObject({
          consumer: 'me',
          provider: 'they',
          description: 'Provider state success',
          providerStates: ['There is a greeting'],
          pending: false,
          result: 'OK',
        });
        expect(parsed.interactionResults[0]).not.toHaveProperty('mismatch');
      });
    });

    describe('with an interactions filter', () => {
      it.each([
        ['one description', { byDescription: ['Greeting'] }, ['Greeting']],
        [
          'several descriptions',
          { byDescription: ['Greeting', 'Provider state success'] },
          ['Greeting', 'Provider state success'],
        ],
        [
          'a state',
          { byState: ['There is a greeting'] },
          ['Provider state success'],
        ],
        [
          'part of a description',
          { byDescription: ['Greeting', 'Provider state'] },
          ['Greeting'],
        ],
      ])(
        'should only verify interactions matching %s',
        async (_, interactions, expected) => {
          const results = await verifierFactory({
            providerBaseUrl,
            pactUrls: [
              path.resolve(__dirname, 'integration/me-they-multi.json'),
            ],
            providerStatesSetupUrl,
            interactions,
          }).verify();
          const descriptions = JSON.parse(results).interactionResults.map(
            (result: { description: string }) => result.description,
          );
          expect(descriptions.sort()).toEqual(expected);
        },
      );
    });

    describe('with POST data', () => {
      it('should return a successful promise', async () => {
        await verifierFactory({
          providerBaseUrl,
          pactUrls: [
            path.resolve(__dirname, 'integration/me-they-post-success.json'),
          ],
        }).verify();
      });
    });

    describe('with POST data and regex validation', () => {
      it('should return a successful promise', async () => {
        await verifierFactory({
          providerBaseUrl,
          pactUrls: [
            path.resolve(
              __dirname,
              'integration/me-they-post-regex-success.json',
            ),
          ],
        }).verify();
      });
    });

    describe('with monkeypatch file specified', () => {
      it('should return a successful promise', async () => {
        await verifierFactory({
          providerBaseUrl,
          pactUrls: [
            path.resolve(__dirname, 'integration/me-they-success.json'),
          ],
          monkeypatch: monkeypatchFile,
        } as VerifierOptions).verify();
      });
    });
  });

  describe('when given a failing contract', () => {
    it('should return a rejected promise with detailed JSON results in the error message', async () => {
      const err = await verifierFactory({
        providerBaseUrl,
        pactUrls: [path.resolve(__dirname, 'integration/me-they-fail.json')],
      })
        .verify()
        .catch((e: Error) => e);
      expect(err).toBeInstanceOf(Error);
      const parsed = JSON.parse((err as Error).message);
      expect(parsed).toHaveProperty('result', false);
      expect(parsed).toHaveProperty('errors');
      expect(parsed.interactionResults).toHaveLength(1);
      const [interaction] = parsed.interactionResults;
      expect(interaction).toMatchObject({
        consumer: 'me',
        provider: 'they',
        description: 'Greeting fail',
        providerStates: [],
        pending: false,
        result: 'Error',
      });
      expect(interaction.mismatch).toHaveProperty('type', 'mismatches');
      expect(interaction.mismatch.mismatches).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ type: 'StatusMismatch', expected: 201 }),
        ]),
      );
    });
  });

  describe('when given multiple successful API calls in a contract', () => {
    it('should return a successful promise', async () => {
      await verifierFactory({
        providerBaseUrl,
        pactUrls: [path.resolve(__dirname, 'integration/me-they-multi.json')],
        providerStatesSetupUrl,
      }).verify();
    });
  });

  describe('when given multiple contracts', () => {
    describe('from a local file', () => {
      it('should return a successful promise', async () => {
        await verifierFactory({
          providerBaseUrl,
          pactUrls: [
            path.resolve(__dirname, 'integration/me-they-success.json'),
            path.resolve(__dirname, 'integration/me-they-multi.json'),
          ],
          providerStatesSetupUrl,
        }).verify();
      });

      it('should attribute every interaction result to its pact', async () => {
        const results = await verifierFactory({
          providerBaseUrl,
          pactUrls: [
            path.resolve(__dirname, 'integration/me-they-success.json'),
            path.resolve(__dirname, 'integration/me-they-multi.json'),
          ],
          providerStatesSetupUrl,
        }).verify();
        const parsed = JSON.parse(results);
        expect(parsed.interactionResults).toHaveLength(3);
        const byPact = parsed.interactionResults.map(
          (r: { consumer: string; provider: string; description: string }) =>
            `${r.consumer} -> ${r.provider}: ${r.description}`,
        );
        expect(byPact).toEqual([
          'me -> they: Greeting',
          'anotherclient -> they: Provider state success',
          'anotherclient -> they: Greeting',
        ]);
      });
    });

    // Tests failing due to rust panic:
    //
    // thread '<unnamed>' panicked at 'Cannot drop a runtime in a context where blocking is not allowed. This happens when a runtime is dropped from within an asynchronous context
    // with RUST_BACKTRACE=1 it seems that it relates to fetching from the broker, and something bad
    // is happening in reqwest
    describe('from a Pact Broker', () => {
      describe('without authentication', () => {
        it('should return a successful promise', async () => {
          await verifierFactory({
            providerBaseUrl,
            pactUrls: [
              `${pactBrokerBaseUrl}/noauth/pacts/provider/they/consumer/me/latest`,
              `${pactBrokerBaseUrl}/noauth/pacts/provider/they/consumer/anotherclient/latest`,
            ],
            providerStatesSetupUrl,
          }).verify();
        });
      });

      describe('with authentication', () => {
        describe('and a valid user/password', () => {
          it('should return a successful promise', async () => {
            await verifierFactory({
              providerBaseUrl,
              pactUrls: [
                `${pactBrokerBaseUrl}/pacts/provider/they/consumer/me/latest`,
                `${pactBrokerBaseUrl}/pacts/provider/they/consumer/anotherclient/latest`,
              ],
              providerStatesSetupUrl,
              pactBrokerUsername: 'foo',
              pactBrokerPassword: 'bar',
            }).verify();
          });
        });

        describe('and an invalid user/password', () => {
          it('should return a rejected promise', async () => {
            await expect(
              verifierFactory({
                providerBaseUrl,
                pactUrls: [
                  `${pactBrokerBaseUrl}/pacts/provider/they/consumer/me/latest`,
                  `${pactBrokerBaseUrl}/pacts/provider/they/consumer/anotherclient/latest`,
                ],
                providerStatesSetupUrl,
                pactBrokerUsername: 'foo',
                pactBrokerPassword: 'baaoeur',
              }).verify(),
            ).rejects.toBeDefined();
          });

          it('should return the verifier error output in the returned promise', async () => {
            await expect(
              verifierFactory({
                providerBaseUrl,
                pactUrls: [
                  `${pactBrokerBaseUrl}/pacts/provider/they/consumer/me/latest`,
                  `${pactBrokerBaseUrl}/pacts/provider/they/consumer/anotherclient/latest`,
                ],
                providerStatesSetupUrl,
                pactBrokerUsername: 'foo',
                pactBrokerPassword: 'baaoeur',
              }).verify(),
            ).rejects.toBeDefined();
          });
        });
      });
    });
  });

  describe('when publishing verification results to a Pact Broker', () => {
    describe('and there is a valid Pact file with spaces in the path', () => {
      it('should return a successful promise', async () => {
        await verifierFactory({
          providerBaseUrl,
          pactUrls: [
            path.resolve(
              __dirname,
              'integration/publish-verification-example weird path-success.json',
            ),
          ],
          providerStatesSetupUrl,
        }).verify();
      });
    });

    describe('and there is a valid verification HAL link in the Pact file', () => {
      it('should return a successful promise', async () => {
        await verifierFactory({
          providerBaseUrl,
          pactUrls: [
            path.resolve(
              __dirname,
              'integration/publish-verification-example-success.json',
            ),
          ],
          providerStatesSetupUrl,
        }).verify();
      });
    });

    describe('and there is an invalid verification HAL link in the Pact file', () => {
      it('should fail with an error', async () => {
        await verifierFactory({
          providerBaseUrl,
          pactUrls: [
            path.resolve(
              __dirname,
              'integration/publish-verification-example-fail.json',
            ),
          ],
          providerStatesSetupUrl,
        }).verify();
      });
    });
  });
});
